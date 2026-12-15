// Count only the DOM work of tile-motion frames, not the measurements in
// the test or the separate one-off read that aims each new transition.
import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/panel-controls.mjs',async page=>{
 const set=values=>page.evaluate(values=>window.panels.set(values),values)
 const advance=ms=>page.clock.runFor(ms)
 const now=Date.now()
 await page.clock.install({time:new Date(now)})
 await page.clock.pauseAt(new Date(now+1000))
 await set({ids:'abcdefghijklmnopqrstuvwxyz0123',mode:'tiles',outer:'',blocked:'xy'})
 await advance(1500)
 await page.evaluate(()=>{
  const root=document.querySelector('[data-glass-accordion]')
  const hosts=new Set(root.querySelectorAll(':scope > [data-glass-accordion-item]'))
  if(hosts.size!==30)throw Error('Expected 30 controlled outer tiles')
  const far=root.querySelector(':scope > [data-glass-accordion-item=z]')
  const style=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'style')
  const children=Object.getOwnPropertyDescriptor(Element.prototype,'children')
  const bounds=Element.prototype.getBoundingClientRect
  const schedule=window.requestAnimationFrame,stop=window.cancelAnimationFrame
  const pending=new Set()
  let frame=null,total
  const empty=()=>({rects:0,panels:0,styles:0,farPanels:0,notifications:0,farNotifications:0})
  window.resetStats=()=>{total={frames:0,...empty()}}
  window.resetStats()
  window.stats=()=>({...total,pending:pending.size})
  window.requestAnimationFrame=fn=>{
   const id=schedule(time=>{
    pending.delete(id)
    frame=empty()
    try{fn(time)}finally{
     if(frame.rects>=hosts.size){
      total.frames++
      for(const key of Object.keys(frame))total[key]+=frame[key]
     }
     frame=null
    }
   })
   pending.add(id)
   return id
  }
  window.cancelAnimationFrame=id=>{pending.delete(id);stop(id)}
  Element.prototype.getBoundingClientRect=function(){
   if(frame&&hosts.has(this))frame.rects++
   return bounds.call(this)
  }
  Object.defineProperty(Element.prototype,'children',{...children,get(){
   if(frame&&hosts.has(this)){
    frame.panels++
    if(this===far)frame.farPanels++
   }
   return children.get.call(this)
  }})
  Object.defineProperty(HTMLElement.prototype,'style',{...style,get(){
   if(frame&&hosts.has(this))frame.styles++
   return style.get.call(this)
  }})
  root.addEventListener('glass-measure',event=>{
   if(frame&&hosts.has(event.target)){
    frame.notifications++
    if(event.target===far)frame.farNotifications++
   }
  },true)
 })
 const reset=()=>page.evaluate(()=>window.resetStats())
 const stats=()=>page.evaluate(()=>window.stats())
 const panel=page.locator('[data-glass-accordion-item=o] > [data-glass-accordion-panel]')
 const height=()=>panel.evaluate(el=>el.getBoundingClientRect().height)
 const current=()=>page.evaluate(()=>window.panels.read().outer)
 await set({outer:'o'})
 await advance(100)
 const partial=await height()
 await advance(1300)
 const full=await height()
 assert.ok(partial>0&&partial<full,'The opening tile must visibly grow')
 assert.equal(await panel.evaluate(el=>el.style.height),'','Return a settled tile to natural height')
 const open=await stats()
 await reset()
 await set({outer:''})
 await advance(1400)
 assert.equal(await height(),0)
 const close=await stats()
 await reset()
 for(const outer of ['j','m','j','l','m','n','p','o']){
  await set({outer})
  await advance(48)
 }
 await advance(1500)
 assert.equal(await current(),'o')
 assert.equal(await height(),full)
 const rapid=await stats()
 await reset()
 await advance(500)
 const idle=await stats()
 assert.equal(idle.pending,0)
 assert.equal(idle.frames,0)
 // A reversal before the first frame must still release the inline height.
 await set({outer:''})
 await set({outer:'o'})
 await advance(1500)
 assert.equal(await panel.evaluate(el=>el.style.height),'')
 assert.equal(await height(),full)
 await page.emulateMedia({reducedMotion:'reduce'})
 await reset()
 await set({outer:'a',inner:'q'})
 await advance(500)
 const reduced=await stats()
 assert.equal(reduced.frames,0)
 assert.equal(await page.getByRole('button',{name:'Inner Q'}).getAttribute('aria-expanded'),'true')
 await page.getByRole('button',{name:'Inner Q'}).press('Home')
 assert.ok(await page.getByRole('button',{name:'Inner P'}).evaluate(el=>el===document.activeElement))
 await page.emulateMedia({reducedMotion:'no-preference'})
 await set({outer:'o'})
 await advance(80)
 assert.ok((await stats()).pending>0,'Unmount during active motion')
 await page.evaluate(()=>window.panels.unmount())
 await reset()
 await advance(1000)
 const removed=await stats()
 assert.equal(removed.frames,0)
 assert.equal(removed.pending,0)
 assert.equal(await page.locator('[data-glass-accordion]').count(),0)
 console.log(JSON.stringify({partial,full,open,close,rapid,idle,reduced,removed}))
 for(const stage of [open,close,rapid]){
  assert.ok(stage.frames>1&&stage.farNotifications>0,'Moving the stack must still notify displaced siblings')
  assert.equal(stage.farPanels,0,'Do not scan the unchanged far tile for a panel on every motion frame')
  assert.ok(stage.styles<stage.rects&&stage.panels<stage.rects,'Avoid full-stack style writes and panel scans')
  assert.equal(stage.pending,0)
 }
 console.log('PASS: animated, reversed and rapid controlled tiles, nested keys, reduced motion, idle and unmount.')
},{reducedMotion:'no-preference',viewport:{width:768,height:900}})
