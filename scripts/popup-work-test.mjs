import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/popup-work.mjs',async page=>{
 const cdp=await page.context().newCDPSession(page)
 const heap=async()=>{
  await cdp.send('HeapProfiler.collectGarbage')
  return (await cdp.send('Runtime.getHeapUsage')).usedSize
 }
 // Diagnostic only. The timed operations and the initial allocation depend
 // on Chromium/V8, and are not a threshold or a retained-node test.
 const mount=()=>page.evaluate(()=>window.surfaces.mount())
 const unmount=()=>page.evaluate(()=>window.surfaces.unmount())
 await mount();await unmount()
 const deltas=[]
 for(let i=0;i<5;i++){
  const before=await heap()
  await mount()
  deltas.push(await heap()-before)
  await unmount()
 }
 console.log('30 live CSS instances, JS heap over unmounted control (B)',deltas)
 await page.evaluate(()=>{
  const stats={geometry:0,RO:0,IO:0,updates:0,raf:0}
  const native=requestAnimationFrame
  window.requestAnimationFrame=fn=>native(t=>{stats.raf++;fn(t)})
  const get=Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect=function(){stats.geometry++;return get.call(this)}
  for(const [proto,keys] of [[Element.prototype,['clientWidth','clientHeight','clientLeft','clientTop']],
    [HTMLElement.prototype,['offsetWidth','offsetHeight','offsetLeft','offsetTop']]]){
   for(const name of keys){
    const desc=Object.getOwnPropertyDescriptor(proto,name)
    Object.defineProperty(proto,name,{...desc,get(){stats.geometry++;return desc.get.call(this)}})
   }
  }
  for(const [key,type] of [['RO','ResizeObserver'],['IO','IntersectionObserver']]){
   const Native=window[type]
   window[type]=class extends Native{
    constructor(callback,...args){super((entries,source)=>{stats.updates++;callback.call(source,entries,source)},...args)}
    observe(el,...args){stats[key]++;return super.observe(el,...args)}
   }
  }
  window.probe={stats,frames:async n=>{while(n-->0)await new Promise(native)}}
 })
 await mount()
 const css=await page.evaluate(async()=>{
  const {frames,stats}=window.probe
  const {initial,update,setOpen}=window.surfaces
  const start=initial(),closed=await update(12)
  for(let i=0;i<6;i++){
   await setOpen(true)
   await frames(2)
   if(document.querySelectorAll('[data-glass-popup][data-glass-off] > [data-glass-card-shadow]').length!==30)throw Error('CSS fallback missing')
   const first=document.querySelector('[data-glass-card-shadow]')
   if(getComputedStyle(first).opacity!=='1')throw Error('Missing card shadow')
   await setOpen(false)
   if(document.querySelector('[data-glass-popup]'))throw Error('Stale CSS panel')
  }
  await setOpen(true)
  const opened=await update(12)
  return {start,closed,opened,stats:{...stats}}
 })
 await page.setViewportSize({width:430,height:670})
 await page.evaluate(async()=>{
  const {frames}=window.probe
  for(let i=0;i<12;i++){scrollBy(0,50);await frames(1)}
  await window.surfaces.setOpen(false)
  await frames(2)
 })
 await page.setViewportSize({width:393,height:852})
 await unmount()
 const after=await page.evaluate(async()=>{
  const reads=await window.surfaces.update(2)
  await window.probe.frames(4)
  return {reads,...window.probe.stats}
 })
 console.log(JSON.stringify({css,after}))
 assert.deepEqual(after,{reads:0,geometry:0,RO:0,IO:0,updates:0,raf:0})
 const noGL=process.argv.includes('--no-webgl')
 if(noGL)await page.evaluate(()=>{
  const original=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(kind,...args){
   return /webgl/i.test(kind)?null:original.call(this,kind,...args)
  }
 })
 // The optical path must still subscribe to tempo and retain the return
 // animation. No assertion relies on the host having a physical GPU.
 const optical=await page.evaluate(async()=>{
  const {mount,setOpen,initial,update,unmount}=window.surfaces
  mount('optical',1)
  const start=initial()
  await setOpen(true)
  const changed=await update(1)
  const host=document.querySelector('[data-glass-host]')
  const active=host.hasAttribute('data-glass-anchor')
  const tempo=host.dataset.glassTempo
  const fallback=document.querySelector('[data-glass-popup]').hasAttribute('data-glass-off')
  await setOpen(false)
  const held=!!document.querySelector('[data-glass-popup][data-closed]')
  await setOpen(true)
  await new Promise(resolve=>setTimeout(resolve,680))
  const reopened=!!document.querySelector('[data-glass-popup][data-open]')
  await setOpen(false)
  await new Promise(resolve=>setTimeout(resolve,680))
  const gone=!document.querySelector('[data-glass-popup]')
  unmount()
  return {start,changed,active,tempo,fallback,held,reopened,gone,unmounted:await update(1)}
 })
 console.log(JSON.stringify({optical}))
 assert.equal(optical.start,1)
 assert.equal(optical.changed,1)
 if(noGL)assert.equal(optical.active,false)
 if(optical.active)assert.equal(optical.tempo,'quick')
 else assert.equal(optical.fallback,true)
 assert.ok(optical.held&&optical.reopened&&optical.gone)
 assert.equal(optical.unmounted,0)
 const remounted=await page.evaluate(async()=>{
  const {mount,setOpen,initial,update,unmount}=window.surfaces
  mount('performance',1)
  const start=initial()
  await setOpen(true)
  const off=!!document.querySelector('[data-glass-popup][data-glass-off]')
  const changed=await update(2)
  await setOpen(false)
  const gone=!document.querySelector('[data-glass-popup]')
  unmount()
  return {start,changed,off,gone}
 })
 console.log(JSON.stringify({remounted}))
 assert.ok(remounted.off&&remounted.gone)
 assert.deepEqual([css.start,css.closed,css.opened],[0,0,0],'CSS popups should not subscribe to optical tempo')
 assert.deepEqual([remounted.start,remounted.changed],[0,0])
})
console.log('PASS: mixed popup anchors, CSS opening and closure, tempo, resize, scroll, teardown and optical quick return')
