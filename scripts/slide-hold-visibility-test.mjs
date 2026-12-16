import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

// Isolate a page becoming hidden without delivering blur/keyup. Native tab
// switches in Chromium usually also blur the control; that path is separate.
await checkComponentPage('scripts/fixtures/slide-shortcuts.mjs',async page=>{
 const slide=page.getByRole('slider',{name:'Confirm request'})
 const start=new Date('2030-01-01T00:00:00Z')
 await page.clock.install({time:start})
 await page.clock.pauseAt(new Date(start.getTime()+60000))
 const run=ms=>page.clock.runFor(ms)
 const visible=show=>page.evaluate(show=>{
  for(const [key,value] of [['hidden',!show],['visibilityState',show?'visible':'hidden']]){
   if(show) delete document[key]
   else Object.defineProperty(document,key,{configurable:true,value})
  }
  document.dispatchEvent(new Event('visibilitychange'))
 },show)
 const count=()=>page.evaluate(()=>confirmAudit.read().requests.length)
 const settle=()=>page.evaluate(()=>confirmAudit.settle(false))
 const results=[]
 for(const [motion,key,hiddenMs] of [
  ['no-preference','Space',0], ['reduce','Enter',0],
  ['no-preference','Enter',1300], ['reduce','Space',1300],
 ]){
  await page.emulateMedia({reducedMotion:motion})
  await page.evaluate(async serial=>{await confirmAudit.set({serial});confirmAudit.clear()},results.length+1)
  await slide.focus()
  await run(100)
  await page.keyboard.down(key)
  await run(220)
  assert.equal(await count(),0)
  await visible(false)
  if(hiddenMs) await run(hiddenMs)
  await visible(true)
  assert(await slide.evaluate(el=>el===document.activeElement))
  await run(1500)
  await page.keyboard.up(key)
  const submissions=await count()
  results.push({motion,key,hiddenMs,submissions})
  if(submissions) {await settle();continue}
  assert.equal(await slide.getAttribute('aria-valuenow'),'0')
  await page.keyboard.down(key)
  await run(1600)
  await page.keyboard.up(key)
  assert.equal(await count(),1,'A fresh key hold should confirm only once')
  await visible(false)
  await run(1200)
  await visible(true)
  assert.equal(await slide.getAttribute('data-state'),'pending','An accepted request must not be cancelled')
  await settle()
  assert.equal(await slide.getAttribute('data-state'),'success')
  assert.equal(await count(),1)
 }
 assert.deepEqual(results.filter(r=>r.submissions),[],'Hiding the page must cancel a pending hold')
},{viewport:{width:600,height:650}})
console.log('PASS: interrupted keyboard holds do not submit after visibility loss; accepted requests settle once')
