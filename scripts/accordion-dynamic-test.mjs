import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/accordion-dynamic.mjs',async page=>{
 page.setDefaultTimeout(16000)
 const set=value=>page.evaluate(v=>window.tileCase(v),value)
 const item=key=>page.locator('[data-glass-accordion-item="'+key+'"]')
 const panel=key=>item(key).locator('[data-glass-accordion-panel]')
 const check=async size=>{
  const natural=await panel('d').evaluate(el=>({
   actual:el.getBoundingClientRect().height,answer:el.firstElementChild.offsetHeight,
   height:el.style.height,inert:el.inert,hidden:el.getAttribute('aria-hidden'),
  }))
  assert.ok(natural.actual>=size&&Math.abs(natural.actual-natural.answer)<1,JSON.stringify(natural))
  assert.deepEqual([natural.height,natural.inert,natural.hidden],['',false,null])
  assert.deepEqual(await panel('x').evaluate(el=>[el.getBoundingClientRect().height,el.inert,el.getAttribute('aria-hidden')]),[0,true,'true'])
  assert.equal(await panel('x').textContent(),'x '+size)
 }
 await set({order:'adxmz'})
 await check(56)
 await set({size:142})
 await check(142)
 await set({size:24})
 await check(24)
 await item('d').evaluate(el=>{
  window.lateMeasurements=0
  el.addEventListener('glass-measure',()=>{if(!el.isConnected)window.lateMeasurements++})
 })
 await set({open:['a']})
 await set({order:'amz'})
 await panel('d').waitFor({state:'detached'})
 await page.waitForFunction(()=>document.querySelector('[data-glass-accordion-item=a] [data-glass-accordion-panel]').style.height==='')
 assert.equal(await page.evaluate(()=>window.lateMeasurements),0)
 console.log('PASS: preselected insertion, immediate replacement, inert closed rows and removal during motion')

 // The far tile moves with the stack but none of its own springs change.
 // Its glass must still be told and its optical canvas repainted in place.
 await set({profile:'optical',size:64,open:[]})
 await page.waitForFunction(()=>!!document.querySelector('[data-glass-accordion-item=z][data-glass-ready] canvas')?.width)
 await item('z').evaluate(el=>{
  const canvas=el.querySelector('canvas'),ctx=canvas.getContext('2d'),draw=ctx.drawImage
  const position=()=>({top:el.getBoundingClientRect().top,canvasTop:canvas.getBoundingClientRect().top})
  const reports=[],paints=[]
  el.addEventListener('glass-measure',()=>reports.push(position().top))
  ctx.drawImage=function(...args){paints.push(position().top);return draw.apply(this,args)}
  window.tileMotion=()=>({position:position(),reports:reports.splice(0),paints:paints.splice(0)})
 })
 const snapshot=()=>page.evaluate(()=>window.tileMotion())
 const start=(await snapshot()).position
 const trigger=page.getByRole('button',{name:'Tile a',exact:true})
 const turn=async open=>{
  await trigger.press('Enter')
  await page.waitForFunction(shown=>{
   const row=document.querySelector('[data-glass-accordion-item=a]')
   const body=row.querySelector('[data-glass-accordion-panel]')
   return row.hasAttribute('data-open')===shown&&!row.style.marginBottom&&
    (shown?!body.style.height&&body.offsetHeight>60:body.offsetHeight===0&&getComputedStyle(body).visibility==='hidden')
  },open)
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
  const {position,reports,paints}=await snapshot()
  assert.ok(reports.length>1&&paints.length>1)
  assert.ok(reports.some(y=>Math.abs(y-position.top)<1)&&paints.some(y=>Math.abs(y-position.top)<1))
  const travel=position.top-start.top
  assert.ok(open?travel>60:Math.abs(travel)<1)
  assert.ok(Math.abs((position.canvasTop-start.canvasTop)-travel)<1,'Canvas must follow its host')
  console.log('PASS:',{open,travel,events:reports.length,paints:paints.length})
 }
 await turn(true)
 await turn(false)
},{reducedMotion:'no-preference',viewport:{width:393,height:700}})
