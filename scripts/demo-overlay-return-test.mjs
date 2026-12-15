// Closing a sheet can leave its focused opener behind an expanded notification.
// Enter through the keyboard, then check the real hit target, including a switch
// to mouse/touch in the middle of the notification visit.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const [width,height,size,forcedColors,touch] of [
  [320,240,32,'none',false],[320,300,32,'active',true],[393,320,32,'active',false],
  [568,240,16,'none',true],[320,747,16,'none',true],[1280,820,16,'none',false],
 ]){
  const label=width+'x'+height
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme:touch?'dark':'light',forcedColors,reducedMotion:'reduce'})
  page.setDefaultTimeout(4500)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const session=await page.context().newCDPSession(page)
  await session.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:Math.round(size*13/16)}})
  await page.goto(origin+'/demo')
  const layers=page.locator('#app[data-vue-ready=true] #layers')
  await layers.waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const push=layers.getByRole('button',{name:'显示三条通知'})
  const trigger=layers.getByRole('button',{name:'打开对话框'})
  const aside=page.locator('#liquid-glass-overlays > aside')
  const front=aside.locator('[data-front]:not([inert])')
  const more=aside.getByRole('button',{name:'Show all 3 notifications'})
  const less=aside.getByRole('button',{name:'Show less'})
  const dialog=page.locator('.glass-vue-dialog')
  const picker=dialog.getByRole('combobox')
  const key=k=>page.keyboard.press(k)
  const focus=t=>t.and(page.locator(':focus-visible')).waitFor()
  const visibleOpener=async()=>{
   await focus(trigger)
   const state=await trigger.evaluate(async el=>{
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
    return {x,y,clear:[r.top+6,y,r.bottom-6].every(h=>[r.left+r.width*.2,x,r.right-r.width*.2].every(w=>el.contains(document.elementFromPoint(w,h))))}
   })
   assert(state.clear,label+' focused trigger covered')
   assert.deepEqual(await aside.locator('[data-glass-toast]').evaluateAll(els=>els.map(el=>el.getAttribute('role'))),['status','alert','status'])
   return state
  }
  await push.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await push.press('Enter')
  await more.waitFor()
  for(let i=0;i<10&&!await trigger.evaluate(el=>el===document.activeElement);i++)await key('Shift+Tab')
  await visibleOpener()
  await key('Enter');await focus(picker)
  await key('F6');await focus(front)
  const openHeight=await aside.evaluate(el=>el.offsetHeight)
  await key('F6');await focus(picker)
  await key('Escape')
  await dialog.waitFor({state:'detached'})
  await visibleOpener()
  await key('F6');await focus(front)
  assert.equal(await aside.evaluate(el=>el.offsetHeight),openHeight,label+' F6 did not restore notifications')
  await key('F6')
  const {x,y}=await visibleOpener()
  if(touch)await page.touchscreen.tap(x,y)
  else await page.mouse.click(x,y)
  await picker.waitFor()
  await key('Escape')
  await dialog.waitFor({state:'detached'})
  await visibleOpener()
  // Switching from keyboard to a finger must not move the button between
  // pointerdown and click. Exercise the cancellation route too.
  if(touch&&height<=300){
   await less.scrollIntoViewIfNeeded()
   const b=await less.boundingBox()
   await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+b.height/2}]})
   assert.deepEqual(await less.boundingBox(),b,label+' moved during press')
   await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
   assert.deepEqual(await less.boundingBox(),b,label+' moved on cancellation')
  }
  const press=async t=>touch?t.tap():t.click()
  await press(less)
  await more.waitFor()
  await press(front.getByRole('button',{name:'Dismiss'}))
  await aside.getByRole('button',{name:'Show all 2 notifications'}).waitFor()
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: Shift+Tab, Esc, F6, notification actions and mouse/touch reopening on six viewports')
}finally{await browser?.close();await server.close()}
