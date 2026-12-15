import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
const server=await preview({configFile:false,logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const [size,colorScheme] of [[16,'light'],[16,'dark'],[32,'light'],[32,'dark']]){
  const name=size+' '+colorScheme
  const page=await browser.newPage({viewport:{width:320,height:300},reducedMotion:'reduce',colorScheme,hasTouch:true})
  page.setDefaultTimeout(6000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:Math.round(size*.8125)}})
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const chapter=n=>page.locator('nav[aria-label=演示章节] a[href="#'+n+'"]')
  const nav=page.locator('nav[aria-label=演示章节]')
  const aside=page.getByRole('complementary',{name:'Notifications'})
  const front=aside.locator('[data-front]:not([inert])')
  const dismiss=front.getByRole('button',{name:'Dismiss'})
  const more=()=>aside.getByRole('button',{name:'Show all 3 notifications'})
  const settle=()=>page.evaluate(async()=>{for(let i=0;i<4;i++)await new Promise(requestAnimationFrame)})
  const key=k=>page.keyboard.press(k)
  const active=node=>node.and(page.locator(':focus-visible'))
  async function hit(node){
   const p=await node.evaluate(el=>{
    const r=el.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2
    return {x,y,ok:[r.top+4,y,r.bottom-4].every(y=>el.contains(document.elementFromPoint(x,y)))}
   })
   assert(p.ok,name+' no clear hit '+JSON.stringify(p))
   return p
  }
  await chapter('layers').press('Enter')
  await page.waitForURL('**/demo#layers')
  await page.getByRole('button',{name:'显示三条通知'}).press('Enter')
  await front.waitFor()
  await chapter('core').evaluate(el=>el.focus({preventScroll:true}))
  await key('Tab')
  await active(chapter('forms')).waitFor()
  await settle()
  const scroll=await page.evaluate(()=>scrollY)
  for(const id of ['core','forms','layers','stress'])await hit(chapter(id))
  await hit(dismiss)
  await key('F6')
  await active(front).waitFor()
  // The opened list owns keyboard scrolling. Collapse using its actual tab
  // stops so a touch target can then be verified after returning.
  await key('Shift+Tab');await key('Shift+Tab')
  await active(aside.getByRole('button',{name:'Show less'})).waitFor()
  await key('Enter')
  await active(more()).waitFor()
  await key('F6')
  await active(chapter('forms')).waitFor()
  await settle()
  assert.equal(await page.evaluate(()=>scrollY),scroll,name+' notification visit moved the chapter')
  await hit(chapter('forms'))
  const p=await hit(dismiss)
  await page.touchscreen.tap(p.x,p.y)
  await aside.getByRole('button',{name:'Show all 2 notifications'}).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS: chapter focus, F6 return and trusted touch Dismiss at '+name)
  await page.close()
 }
}finally{await browser?.close();await server.close()}
