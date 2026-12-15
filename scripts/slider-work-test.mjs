import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/slider-work.mjs',async page=>{
 page.setDefaultTimeout(12000)
 await page.evaluate(()=>{
  let totals
  const reset=()=>{totals={width:0,rect:0,resize:0,raf:0,copies:0}}
  reset()
  const slider=el=>el.getAttribute('role')==='slider'
  const width=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'offsetWidth')
  Object.defineProperty(HTMLElement.prototype,'offsetWidth',{...width,get(){
   if(slider(this))totals.width++
   return width.get.call(this)
  }})
  const rect=Element.prototype.getBoundingClientRect
  Element.prototype.getBoundingClientRect=function(){if(slider(this))totals.rect++;return rect.call(this)}
  const active=new Map()
  const Native=window.ResizeObserver
  window.ResizeObserver=class extends Native{
   constructor(cb,...args){super((entries,source)=>{
    for(const entry of entries)if(slider(entry.target))totals.resize++
    cb.call(source,entries,source)
   },...args)}
   observe(el,options){
    if(slider(el))active.set(el,this)
    return super.observe(el,options)
   }
   unobserve(el){active.delete(el);return super.unobserve(el)}
   disconnect(){for(const [el,o] of active)if(o===this)active.delete(el);return super.disconnect()}
  }
  // Disabled ancestor monitoring is separate from rail sizing. It must
  // remain active even with no pointer on any of the 24 sliders.
  const groups=new Set(),Mutations=window.MutationObserver
  window.MutationObserver=class extends Mutations{
   observe(node,options){
    if(node instanceof HTMLFieldSetElement&&options?.attributeFilter?.includes('disabled'))groups.add(this)
    return super.observe(node,options)
   }
   disconnect(){groups.delete(this);return super.disconnect()}
  }
  const native=requestAnimationFrame,cancel=cancelAnimationFrame,pending=new Set()
  window.requestAnimationFrame=fn=>{
   const id=native(t=>{pending.delete(id);totals.raf++;fn(t)})
   pending.add(id)
   return id
  }
  window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id)}
  const draw=CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
   if(this.canvas.parentElement&&slider(this.canvas.parentElement))totals.copies++
   return draw.apply(this,args)
  }
  window.probe={
   reset,
   read:()=>({...totals,active:active.size,groups:groups.size,pending:pending.size,canvases:document.querySelectorAll('[role=slider] canvas').length}),
   frame:()=>new Promise(native),
   async settle(){
    let quiet=0
    for(let i=0;i<200;i++){
     await new Promise(native)
     quiet=pending.size?0:quiet+1
     if(quiet>=5)return
    }
    throw Error('Slider work did not settle')
   },
  }
 })
 const reset=()=>page.evaluate(()=>window.probe.reset())
 const read=()=>page.evaluate(()=>window.probe.read())
 const settle=()=>page.evaluate(()=>window.probe.settle())
 const set=v=>page.evaluate(v=>window.ranges.set(v),v)
 const first=page.getByRole('slider',{name:'Level 0',exact:true})
 const check=async value=>{
  assert.equal(await first.getAttribute('aria-valuenow'),String(value))
  assert.equal(await page.evaluate(()=>new FormData(document.querySelector('form')).get('level0')),String(value))
 }
 const width=async w=>page.evaluate(async w=>{
  document.querySelector('form').style.width=w+'px'
  await window.probe.frame();await window.probe.frame()
 },w)
 const results=[]
 for(const profile of ['performance','optical']){
  const optical=profile==='optical'
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.evaluate(()=>scrollTo(0,0))
  await reset()
  await page.evaluate(mode=>window.ranges.mount(mode),profile)
  if(optical)await page.waitForFunction(()=>window.probe.read().copies>0)
  await settle()
  const mount=await read()
  assert.equal(mount.canvases,optical?24:0)
  await reset()
  await settle()
  const idle=await read()
  assert.equal(idle.width+idle.rect+idle.raf+idle.copies,0)
  await reset()
  await set({all:61})
  await settle()
  const shown=await read()
  await check(61)
  assert.equal(shown.width+shown.rect,0)
  if(optical)assert.ok(shown.copies>0)
  await set({showValue:false})
  await settle()
  await reset()
  await set({all:64})
  await settle()
  const bare=await read()
  await set({showValue:true})
  await settle()
  await page.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
  await settle()
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('[role=slider],[role=slider] canvas')].every(el=>el.getBoundingClientRect().bottom<0)))
  await reset()
  await set({all:79})
  await settle()
  const hidden=await read()
  assert.equal(hidden.copies,0)
  assert.ok(await page.evaluate(()=>{
   const form=new FormData(document.querySelector('form'))
   const rows=[...document.querySelectorAll('[role=slider]')]
   return rows.length===24&&rows.every((el,i)=>el.getAttribute('aria-valuenow')==='79'&&form.get('level'+i)==='79')
  }))
  await set({showValue:false})
  await settle()
  await reset()
  await set({all:23})
  await settle()
  const hiddenBare=await read()
  assert.equal(hiddenBare.copies,0)
  await set({showValue:true})
  await settle()
  await reset()
  for(const w of [280,350,210,388,320,300])await width(w)
  await settle()
  const resized=await read()
  await page.emulateMedia({reducedMotion:'reduce'})
  await reset()
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
  await settle()
  const returned=await read()
  if(optical)assert.ok(returned.copies>0)
  await set({all:50})
  await settle()
  const box=await first.boundingBox()
  const x=box.x+box.width/2,y=box.y+box.height/2
  await page.mouse.move(x,y)
  await settle()
  await reset()
  await page.mouse.down()
  await settle()
  const pressed=await read()
  await check(50)
  await reset()
  await page.mouse.move(x+54,y,{steps:12})
  const moves=await read()
  assert.equal(moves.rect+moves.width,0,'Do not remeasure on pointer moves')
  await check(68)
  await reset()
  await width(180)
  await page.mouse.move(x+36,y)
  await check(70)
  // Keep the grab point and vary both the container and the viewport.
  await width(430)
  await page.mouse.move(x+86,y)
  await check(70)
  await page.setViewportSize({width:332,height:380})
  await settle()
  await page.mouse.move(x+60,y)
  await check(70)
  await page.setViewportSize({width:560,height:380})
  await settle()
  await page.mouse.move(x-86,y)
  await check(30)
  const liveResize=await read()
  await reset()
  await page.mouse.up()
  await settle()
  const released=await read()
  await reset()
  await set({all:0,min:0,max:10,step:3})
  for(const [key,value] of [['PageUp',3],['End',10],['ArrowLeft',9],['Home',0]]){
   await first.press(key)
   await check(value)
  }
  await set({min:-1,max:1,step:.05})
  await first.press('ArrowLeft');await check(-.05)
  const keyboard=await read()
  await set({min:0,max:100,step:1,all:50})
  await width(300)
  await settle()
  const interrupted=[]
  for(const key of ['readOnly','group']){
   await page.mouse.move(x,y)
   await page.mouse.down()
   await set({[key]:true})
   await settle()
   interrupted.push((await read()).active)
   await page.mouse.move(x+60,y)
   await page.mouse.up()
   assert.equal(await first.getAttribute('aria-valuenow'),'50')
   assert.equal(await page.evaluate(()=>new FormData(document.querySelector('form')).get('level0')),key==='group'?null:'50')
   await set({[key]:false})
   await settle()
   await check(50)
  }
  await page.mouse.move(x,y)
  await page.mouse.down()
  await first.evaluate(el=>el.addEventListener('pointermove',e=>el.releasePointerCapture(e.pointerId),{once:true}))
  await page.mouse.move(x+15,y)
  await page.mouse.move(x+45,y)
  await settle()
  await check(55)
  interrupted.push((await read()).active)
  await page.mouse.up()
  await set({all:50})
  await settle()
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width*.8,y,id:1}]})
  await check(80)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  await settle()
  await check(50)
  interrupted.push((await read()).active)
  await page.mouse.move(x,y)
  await page.mouse.down()
  const held=(await read()).active
  await reset()
  await page.evaluate(()=>window.ranges.unmount())
  await page.mouse.up()
  await settle()
  const disposed=await read()
  assert.equal(disposed.active+disposed.pending+disposed.canvases+disposed.groups,0)
  await reset()
  await page.mouse.move(x+10,y)
  await settle()
  const after=await read()
  const sample={profile,mount,idle,shown,bare,hidden,hiddenBare,resized,returned,pressed,moves,liveResize,released,keyboard,interrupted,held,disposed,after}
  results.push(sample)
  console.log(JSON.stringify(sample))
 }
 const css=results[0]
 for(const stage of ['mount','idle','shown','bare','hidden','hiddenBare','resized','returned','released','keyboard']){
  assert.equal(css[stage].active,0,'CSS rails must only be observed during a gesture: '+stage)
  assert.equal(css[stage].groups,24,'Keep disabled ancestor detection: '+stage)
 }
 assert.equal(css.mount.width+css.resized.width+css.resized.resize,0)
 assert.equal(css.pressed.active,1)
 assert.equal(css.liveResize.active,1)
 assert.equal(css.held,1)
 assert.deepEqual(css.interrupted,[0,0,0,0])
 assert.equal(css.bare.raf+css.hidden.raf+css.hiddenBare.raf,0)
 assert.equal(results[1].mount.active,24,'Optical canvas sizing stays live')
 console.log('PASS: 24 sliders, inactive sizing, live container and viewport resizing, externally controlled numbers, form, capture and touch cancellation.')
},{viewport:{width:560,height:380},reducedMotion:'no-preference',hasTouch:true})
