import {pathToFileURL} from 'node:url'
import {offlineOutput} from './offline-output.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 const page=await context.newPage()
 const cdp=await context.newCDPSession(page)
 const errs=[]
 page.on('pageerror',e=>errs.push(e.message))
 await page.goto(pathToFileURL(offlineOutput).href,{waitUntil:'domcontentloaded'})
 async function touch(locator,from,to,steps=16,cancel=false){
  await locator.scrollIntoViewIfNeeded()
  const b=await locator.boundingBox()
  assert.ok(b&&b.width>0)
  const a=from(b),z=to(b)
  const event=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:0,radiusX:3,radiusY:3,force:1}]})
  await event('touchStart',...a)
  for(let i=1;i<=steps;i++){
   await event('touchMove',a[0]+(z[0]-a[0])*i/steps,a[1]+(z[1]-a[1])*i/steps)
   await page.waitForTimeout(14)
  }
  await event(cancel?'touchCancel':'touchEnd',...z)
 }
 const tabs=page.getByRole('radiogroup',{name:'View',exact:true})
 await tabs.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 const week=tabs.getByRole('radio',{name:'Week',exact:true})
 const month=tabs.getByRole('radio',{name:'Month',exact:true})
 const center=async tab=>{
  const b=await tab.boundingBox()
  assert.ok(b&&b.width>0)
  return [b.x+b.width/2,b.y+b.height/2]
 }
 const a=await center(week),z=await center(month)
 await touch(tabs,()=>a,()=>z,10,true)
 assert.equal(await week.getAttribute('aria-checked'),'true','A cancelled swipe must not change the selected tab')
 await touch(tabs,()=>a,()=>z,10)
 assert.equal(await month.getAttribute('aria-checked'),'true','Touch capture must transfer from the label to the group')
 const slide=page.getByRole('slider',{name:'滑动确认发送'})
 await touch(slide,b=>[b.x+25,b.y+b.height/2],b=>[b.x+b.width*.27,b.y+b.height/2],18)
 await page.waitForFunction(()=>document.querySelector('[role=slider][aria-label="滑动确认发送"]')?.getAttribute('aria-valuenow')==='0',{},{timeout:9000})
 await touch(slide,b=>[b.x+25,b.y+b.height/2],b=>[b.x+b.width-13,b.y+b.height/2],23)
 await page.getByRole('complementary',{name:'Notifications'}).getByText('Message sent',{exact:true}).waitFor({timeout:16000})
 const range=page.getByRole('slider',{name:'亮度'})
 const before=Number(await range.getAttribute('aria-valuenow'))
 await touch(range,b=>[b.x+b.width*.45,b.y+b.height/2],b=>[b.x+b.width*.76,b.y+b.height/2])
 assert.ok(Number(await range.getAttribute('aria-valuenow'))>before)
 const scene=page.locator('[data-showcase-scene]')
 await scene.getByRole('button',{name:'密度：8',exact:true}).click()
 const pane=scene.getByRole('region',{name:'渲染压力滚动区'})
 await pane.scrollIntoViewIfNeeded()
 const card=scene.getByRole('button',{name:'Layer 3',exact:true})
 await card.scrollIntoViewIfNeeded()
 assert.equal(await card.evaluate(button=>{
  const b=button.getBoundingClientRect()
  return button.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
 }),true,'The swipe must begin on the visible card button')
 const previous=await page.locator('footer output').textContent()
 await touch(card,b=>[b.x+b.width/2,b.y+b.height/2],b=>[b.x+b.width/2,b.y+b.height/2-145],18)
 await page.waitForFunction(()=>document.querySelector('[aria-label="渲染压力滚动区"]').scrollTop>60)
 assert.equal(await page.locator('footer output').textContent(),previous,'A swipe starting on a card button must not activate it')
 assert.deepEqual(errs,[])
 console.log('PASS: tab swipe and cancellation, touch cancellation and full slide, range drag and card-button-safe nested touch scrolling at 390×844 / DPR 2')
}finally{await browser.close()}
