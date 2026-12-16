import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

for(const {width,height,size} of [{width:393,height:720,size:16},{width:320,height:240,size:32}]){
 await checkComponentPage('scripts/fixtures/accordion-opening-size.mjs',async page=>{
  const session=await page.context().newCDPSession(page)
  await session.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:size}})
  const targets=()=>page.evaluate(()=>openingSizeAudit.targets())
  const whenDone=()=>page.waitForFunction(()=>openingSizeAudit.targets().length===0)
  for(const variant of ['tiles','pills']){
   const open=page.getByRole('button',{name:'Panel 0',exact:true})
   const load=page.getByRole('button',{name:'Load after opening',exact:true})
   const panel=page.locator('[data-glass-accordion-item="0"] [data-glass-accordion-panel]')
   const bounds=()=>panel.evaluate(el=>el.getBoundingClientRect().height)
   // A real click/Enter arms the same production transition as the public component.
   await load.click()
   if(variant==='tiles')await open.click()
   else await open.press('Enter')
   const samples=await page.evaluate(()=>openingSizeAudit.sample(1650))
   assert(samples.some(s=>s.fixed&&s.lines===12),'The first result must arrive during animation')
   const released=samples.findIndex((s,i)=>i>0&&!s.fixed&&samples[i-1].fixed)
   assert(released>0,'Animation must release its temporary height')
   const previous=samples[released-1],current=samples[released]
   assert.equal(current.lines,6)
   assert(Math.abs(current.height-previous.height)<25,JSON.stringify({variant,width,previous,current}))
   assert(current.height>=current.natural,'Final content must fit')
   assert(samples.some(s=>s.fixed&&s.owners.length===1),'Measure a moving item')
   assert(samples.every(s=>s.owners.length<=1&&s.owners.every(k=>k==='0')),'Only the opening item should have a measured target')
   await whenDone()
   await page.getByRole('button',{name:'Update collapsed rows',exact:true}).click()
   assert.deepEqual(await targets(),[],'Closed rows must stay unobserved when their contents change')
   assert.deepEqual(await page.locator('[data-glass-accordion-item="5"] [data-glass-accordion-panel]').evaluate(e=>[e.inert,e.getAttribute('aria-hidden')]),[true,'true'])
   // Close at rest; no growth observer may be left over while collapsing.
   if(variant==='tiles')await open.press('Enter')
   else await page.getByRole('button',{name:'Close',exact:true}).click()
   await whenDone()
   await page.waitForFunction(()=>document.querySelector('[data-glass-accordion-item="0"] [data-glass-accordion-panel]').inert)
   await open.press('Enter')
   await page.waitForFunction(()=>document.querySelector('[data-glass-accordion-item="0"]').hasAttribute('data-open'))
   // Reverse or leave while the next opening is in flight.
   if(variant==='tiles')await open.press('Enter')
   else await panel.press('Escape')
   await whenDone()
   await open.press('Enter')
   await page.getByRole('link',{name:'Leave',exact:true}).click()
   await page.getByRole('heading',{name:'Other route'}).waitFor()
   assert.deepEqual(await targets(),[])
   await page.getByRole('link',{name:'Return',exact:true}).click()
   assert.equal(await open.getAttribute('aria-expanded'),'false')
   await page.emulateMedia({reducedMotion:'reduce'})
   await open.press('Enter')
   await page.waitForFunction(()=>document.querySelector('[data-glass-accordion-item="0"] [data-glass-accordion-panel]').inert===false)
   assert.ok(await bounds()>0)
   assert.deepEqual(await targets(),[],'Reduced-motion opening should not start a growth observer')
   await page.emulateMedia({reducedMotion:'no-preference'})
   console.log(JSON.stringify({variant,width,height,size,release:current.height-previous.height,heightAtRest:current.height}))
   if(variant==='tiles')await page.getByRole('button',{name:'Change variant'}).click()
  }
 },{viewport:{width,height},reducedMotion:'no-preference'})
}
console.log('PASS: opening content grows and shrinks without a release jump; observers follow only the opening item.')
