// A Reka modal disables pointer events outside it. An overlapping toast can
// still hide the correct hit target, so check paint order as well as taps.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
// The compact tile can be taller than a short screen at doubled type.
// Measure the actual hit targets, then tap without locator auto-scrolling.
async function compactActions(page,session,height){
 const label='320x'+height+' compact toast'
 await page.setViewportSize({width:320,height})
 await page.goto(origin+'/demo')
 await page.locator('#app[data-vue-ready=true] #layers').waitFor()
 await page.evaluate(()=>document.fonts.ready.then(()=>null))
 const trigger=page.locator('#layers').getByRole('button',{name:'显示三条通知'})
 await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await trigger.press('Enter')
 const aside=page.locator('#liquid-glass-overlays aside')
 const more=aside.getByRole('button',{name:'Show all 3 notifications'})
 const close=aside.locator('[data-front] .liquid-toast-close')
 const less=aside.getByRole('button',{name:'Show less'})
 const front=aside.locator('[data-glass-toast][data-front]:not([inert])')
 const center=async target=>{
  await target.waitFor()
  const hit=await target.evaluate(el=>{
   const r=el.getBoundingClientRect(),x=r.left+r.width/2
   return {x,y:r.top+r.height/2,top:r.top,bottom:r.bottom,height:innerHeight,
    clear:[r.top+3,r.top+r.height/2,r.bottom-3].every(y=>el.contains(document.elementFromPoint(x,y)))}
  })
  assert(hit.clear&&hit.top>=0&&hit.bottom<=hit.height,label+' action clipped: '+JSON.stringify(hit))
  return hit
 }
 const tap=async target=>{const {x,y}=await center(target);await page.touchscreen.tap(x,y)}
 await center(more);await center(close)
 const y=await page.evaluate(()=>scrollY)
 const copy=front.locator('.liquid-toast-content > div')
 // A tap during native fling can stop the scroll instead of activating +2.
 const idle=await copy.evaluateHandle(el=>{
  const state={ended:false}
  el.addEventListener('scrollend',()=>state.ended=true,{once:true})
  return state
 })
 const r=await copy.boundingBox()
 const touch=(type,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:y===null?[]:[{x:r.x+r.width/2,y}]})
 await touch('touchStart',r.y+r.height-5)
 for(let i=1;i<=8;i++)await touch('touchMove',r.y+r.height-5-(r.height-10)*i/8)
 await touch('touchEnd',null)
 await page.waitForFunction(state=>state.ended,idle)
 await idle.dispose()
 assert(await copy.evaluate(el=>el.scrollTop>0),label+' copy did not scroll')
 assert.equal(await page.evaluate(()=>scrollY),y,label+' scrolled the page')
 await tap(more);await tap(less)
 await aside.locator('.liquid-toast-head').waitFor({state:'detached'})
 await center(more)
 await page.keyboard.press('F6')
 await front.and(page.locator(':focus-visible')).waitFor()
 await page.keyboard.press('Shift+Tab');await page.keyboard.press('Shift+Tab')
 await less.and(page.locator(':focus-visible')).waitFor()
 await page.keyboard.press('Enter')
 await more.and(page.locator(':focus-visible')).waitFor()
 await center(more);await center(close)
 assert.equal(await aside.locator('[data-glass-toast]').count(),3)
 await tap(close)
 await aside.getByRole('button',{name:'Show all 2 notifications'}).waitFor()
 await front.getByText('Upload needs attention',{exact:true}).waitFor()
 // The motion guard must not suppress horizontal tracking or dismissal.
 await aside.locator('[data-front][inert]').waitFor({state:'detached'})
 const next=await copy.boundingBox(),start=next.x+next.width-12
 const swipe=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x===null?[]:[{x,y:next.y+12}]})
 await swipe('touchStart',start)
 for(let i=1;i<=8;i++)await swipe('touchMove',start-16*i)
 const shifted=await front.evaluate(el=>!el.hasAttribute('data-toast-drag-y')&&new DOMMatrix(getComputedStyle(el).transform).m41 < -90)
 assert(shifted,label+' lost horizontal tracking')
 await swipe('touchEnd',null)
 await front.getByText('Background sync',{exact:true}).waitFor()
}
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const [width,height,size,colorScheme,forcedColors] of [
  [320,240,32,'light','none'],[320,300,32,'dark','active'],
  [393,320,32,'light','active'],[568,240,16,'dark','none'],[1280,820,16,'light','none'],
 ]){
  const label=[width,height,size,colorScheme,forcedColors].join('/')
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme,forcedColors,reducedMotion:'reduce'})
  page.setDefaultTimeout(5500)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const session=await page.context().newCDPSession(page)
  await session.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:Math.round(size*13/16)}})
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true] #layers').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const open=async name=>{
   const trigger=page.locator('#layers').getByRole('button',{name,exact:true})
   await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
   await trigger.press('Enter')
  }
  const focus=target=>target.and(page.locator(':focus')).waitFor()
  const order=async(target,visiting=false)=>{
   await focus(target)
   const state=await target.evaluate(async el=>{
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    const notices=document.querySelector('#liquid-glass-overlays aside')
    const panel=document.querySelector('[role=listbox]')||document.querySelector('.glass-vue-dialog')
    const a=notices.getBoundingClientRect(),b=panel.getBoundingClientRect(),r=el.getBoundingClientRect()
    const x=r.left+r.width/2,y=r.top+r.height/2
    return {notices:Number(getComputedStyle(notices).zIndex),panel:Number(getComputedStyle(panel).zIndex),
     overlap:a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top,
     count:notices.querySelectorAll('[data-glass-toast]').length,hit:el.contains(document.elementFromPoint(x,y)),x,y}
   })
   assert.equal(state.count,3,label+' the notices must remain mounted')
   if(visiting||!state.overlap)assert(state.notices>state.panel,label+' notification stack should stay in front')
   else assert(state.notices<state.panel,label+' inactive stack covers the active panel')
   if(!visiting)assert(state.hit,label+' unreachable target')
   return state
  }
  const tap=async target=>{
   const {x,y}=await order(target)
   await page.touchscreen.tap(x,y)
  }
  await open('显示三条通知')
  await page.locator('[data-toast-more]').waitFor()
  await open('打开对话框')
  const dialog=page.locator('.glass-vue-dialog')
  const picker=dialog.getByRole('combobox')
  await order(picker)
  await page.keyboard.press('F6')
  await order(page.locator('[data-glass-toast][data-front]'),true)
  await page.keyboard.press('F6')
  await tap(picker)
  const list=page.getByRole('listbox')
  await list.waitFor()
  await page.keyboard.press('End')
  await tap(list.getByRole('option',{name:'Viewer'}))
  await list.waitFor({state:'detached'})
  await focus(picker)
  assert.match(await picker.innerText(),/Viewer/)
  await page.keyboard.press('Tab')
  await tap(dialog.getByRole('button',{name:'保存',exact:true}))
  await dialog.waitFor({state:'detached'})
  assert.equal(await page.locator('footer output').textContent(),'Dialog confirmed')
  if(width===320)await compactActions(page,session,height===300?180:240)
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: Demo dialog and nested select stay readable during live notifications and a keyboard F6 visit; touch select/save and short-screen notification actions, forced colors and desktop')
}finally{await browser?.close();await server.close()}
