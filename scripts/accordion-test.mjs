import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
const url='http://127.0.0.1:4190'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4190','--strictPort'],{stdio:'inherit'})
let browser
const wait=(ms)=>new Promise(r=>setTimeout(r,ms))
try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break}catch{}await wait(100)}
 browser=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({viewport:{width:1100,height:900},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'/demo')
 await page.locator('#app[data-vue-ready="true"]').waitFor()
 const list=page.locator('[data-glass-accordion]').first()
 const one=list.getByRole('button',{name:'外观',exact:true})
 await one.press('Enter')
 const content=list.getByRole('region',{name:'外观',exact:true})
 await content.waitFor()
 assert.equal(await page.evaluate(()=>document.activeElement?.hasAttribute('data-glass-accordion-panel')),true)
 const last=list.getByRole('button',{name:'访问权限',exact:true})
 for(const nav of ['Home','ArrowDown']){
  await last.press(nav)
  assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'通知')
 }
 const next=list.getByRole('button',{name:'Next',exact:true})
 await next.click()
 await list.getByRole('region',{name:'通知',exact:true}).waitFor()
 assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'Next')
 await next.press('Escape')
 await list.getByRole('region',{name:'通知',exact:true}).waitFor({state:'hidden'})
 assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'通知')
 await page.goto(url+'/docs/accordion')
 await page.locator('#app[data-vue-ready="true"]').waitFor()
 const tile=page.locator('[data-glass-accordion][data-variant=tiles]').first()
 const first=tile.getByRole('button',{name:'Appearance',exact:true})
 const second=tile.getByRole('button',{name:'Notifications',exact:true})
 await first.focus()
 await first.press('ArrowDown')
 assert.equal(await page.evaluate(()=>document.activeElement?.textContent?.trim()),'Notifications')
 await second.press('Enter')
 const details=tile.getByRole('region',{name:'Notifications',exact:true})
 await details.waitFor()
 assert.ok((await details.boundingBox()).height>4)
 await second.press('Enter')
 await details.waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 const animated=await browser.newPage({viewport:{width:1000,height:1000},reducedMotion:'no-preference'})
 animated.on('pageerror',e=>errors.push(e.message))
 await animated.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await animated.goto(url+'/docs/accordion')
 await animated.locator('#app[data-vue-ready="true"]').waitFor()
 const pills=animated.locator('[data-glass-accordion][data-variant=pills]').first()
 const host=pills.locator('[data-glass-accordion-item]').first()
 await host.getByRole('button').waitFor()
 const geometry=await host.evaluate(async el=>{
  const events=[]
  el.addEventListener('glass-measure',()=>{events.push({width:Math.round(el.getBoundingClientRect().width),height:Math.round(el.getBoundingClientRect().height),written:!!el.style.width})})
  const start=el.getBoundingClientRect()
  el.querySelector('button').click()
  const deadline=performance.now()+5000
  while(performance.now()<deadline && !(events.some(x=>x.written)&&!el.style.width))await new Promise(r=>setTimeout(r,70))
  const end=el.getBoundingClientRect()
  return {start:Math.round(start.width),end:Math.round(end.width),motion:events.some(x=>x.written),distinct:new Set(events.map(x=>x.width)).size}
 })
 assert.equal(geometry.motion,true)
 assert.ok(geometry.distinct>=2&&geometry.end>geometry.start,JSON.stringify(geometry))
 // Leave through the actual SPA router while a tile is still growing.
 const moving=animated.locator('[data-glass-accordion][data-variant=tiles]').first()
 const title=moving.getByRole('button',{name:'Appearance',exact:true})
 await title.scrollIntoViewIfNeeded()
 // Pin wall time until pauseAt completes: a slow driver must not outrun
 // the pause target. Then let Date advance with the manual timer ticks.
 const start=new Date('2026-01-01T12:00:00Z')
 await animated.clock.install({time:start})
 await animated.clock.setFixedTime(start)
 await animated.clock.pauseAt(start)
 await animated.clock.setSystemTime(start)
 await moving.evaluate(el=>{
  const host=el.querySelector('[data-glass-accordion-item=first]')
  window.tileRoute={before:0,late:0}
  host.addEventListener('glass-measure',()=>{
   if(host.isConnected)window.tileRoute.before++
   else window.tileRoute.late++
  })
 })
 await title.press('Enter')
 await animated.clock.runFor(80)
 assert.ok(await moving.evaluate(el=>{
  const h=el.querySelector('[data-glass-accordion-item=first] [data-glass-accordion-panel]')
  return window.tileRoute.before>1&&parseFloat(h.style.height)>0&&h.offsetHeight<h.firstElementChild.offsetHeight
 }),'Leave a partially open panel, not a settled one')
 await animated.locator('footer a[href="/sponsors"]').evaluate(el=>el.click())
 await animated.waitForURL('**/sponsors')
 await moving.waitFor({state:'detached'})
 await animated.clock.runFor(1100)
 assert.equal(await animated.evaluate(()=>window.tileRoute.late),0)
 assert.deepEqual(errors,[])
 console.log('PASS: accordion route exit during a tile transition')
 console.log('PASS: accordion morph dimensions, tiles, keyboard navigation, persistent step focus, Escape and focus return, reduced motion')
}finally{await browser?.close();server.kill()}
