import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/tabs-no-resize-observer.mjs',async page=>{
 assert.equal(await page.evaluate(()=>typeof ResizeObserver),'undefined')
 const group=page.getByRole('radiogroup',{name:'Options'})
 const radios=group.getByRole('radio')
 const read=()=>group.evaluate(el=>({
  width:el.clientWidth,overflow:el.scrollWidth>el.clientWidth,action:getComputedStyle(el).touchAction,left:el.scrollLeft,
  outer:[window.scrollX,window.scrollY,el.parentElement.scrollLeft],
 }))
 await page.getByRole('button',{name:'Before'}).press('Tab')
 assert(await radios.first().evaluate(el=>el===document.activeElement))
 const before=await read()
 assert(before.overflow)
 await page.keyboard.press('End')
 assert(await radios.last().evaluate(el=>{
  const target=el.getBoundingClientRect(),rail=el.closest('[role=radiogroup]').getBoundingClientRect()
  return el===document.activeElement && el.getAttribute('aria-checked')==='true' && target.left>=rail.left && target.right<=rail.right
 }))
 const after=await read()
 assert(after.left>0)
 assert.deepEqual(after.outer,before.outer)
 // There is no size observer, but the initial and option-driven measurements
 // still adapt touch action without adding a page-level listener.
 assert(before.action.includes('pan-x'))
 await page.evaluate(()=>window.makeTabsFit())
 const fits=await read()
 assert.deepEqual([fits.width,fits.overflow,fits.action],[before.width,false,'pan-y'])
 assert.deepEqual(await page.evaluate(()=>window.tabsMountErrors),[],'Vue must not intercept an observer construction error')
})
console.log('PASS: no ResizeObserver, no page error, local End-key reveal and option-driven native panning')
