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
 const probeReads=()=>page.evaluate(()=>window.tabsWidthReads()['inline-probe'])
 const probeBefore=await probeReads()
 await page.keyboard.press('End')
 assert(await radios.last().evaluate(el=>{
  const target=el.getBoundingClientRect(),rail=el.closest('[role=radiogroup]').getBoundingClientRect()
  return el===document.activeElement && el.getAttribute('aria-checked')==='true' && target.left>=rail.left && target.right<=rail.right
 }))
 const after=await read()
 assert(after.left>0)
 assert.deepEqual(after.outer,before.outer)
 assert.equal(await probeReads(),probeBefore,'Selecting a tab must not measure a sibling with unchanged inline labels')
 // There is no size observer, but the initial and option-driven measurements
 // still adapt touch action without adding a page-level listener.
 assert(before.action.includes('pan-x'))
 const resize=async(patch,overflow)=>{
  const measure=()=>page.evaluate(()=>window.tabsWidthReads()['fallback-tabs'])
  const count=await measure()
  await page.evaluate(patch=>window.configureTabSizing(patch),patch)
  assert.equal(await measure()-count,1,'A real sizing-input change must be measured once')
  const current=await read()
  assert.deepEqual([current.width,current.overflow,current.action],[before.width,overflow,overflow?'pan-x pan-y':'pan-y'])
 }
 await resize({labels:['A','B','C','D']},false)
 await resize({labels:['D','C','B','A']},false)
 assert.deepEqual(await radios.allTextContents(),['D','C','B','A'])
 await resize({labels:['D','C','B','A','E','F']},true)
 await resize({labels:['D','C','B','A']},false)
 await resize({size:'lg'},true)
 await resize({size:'sm'},false)
 assert.deepEqual(await page.evaluate(()=>window.tabsMountErrors),[],'Vue must not intercept an observer construction error')
})
console.log('PASS: no ResizeObserver, no sibling measurement on selection, local End-key reveal, and label/count/size-driven native panning')
