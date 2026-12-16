import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

const discrepancies=[]
await checkComponentPage('scripts/fixtures/slide-geometry-change.mjs',async page=>{
 const cdp=await page.context().newCDPSession(page)
 const control=page.getByRole('slider',{name:'Confirm',exact:true})
 const light=()=>control.evaluate(el=>{
  const r=el.getBoundingClientRect(),t=el.querySelector('[data-glass-slide=thumb]').getBoundingClientRect()
  return {left:r.left,top:r.top,width:r.width,height:r.height,thumb:[t.left+t.width/2,t.top+t.height/2],
    value:Number(el.getAttribute('aria-valuenow')),min:Number(el.getAttribute('aria-valuemin')),max:Number(el.getAttribute('aria-valuemax')),
    state:el.dataset.state,busy:el.getAttribute('aria-busy'),cursor:el.style.cursor,
    focused:el===document.activeElement}
 })
 const read=()=>page.evaluate(()=>window.confirmGeometry.read())
 const refresh=()=>page.evaluate(()=>window.confirmGeometry.fresh())
 const resize=(w,s)=>page.evaluate(([width,size])=>window.confirmGeometry.size(width,size),[w,s])
 const afterFrame=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
 const insideTrack=view=>view.thumb[0]>=view.left && view.thumb[0]<=view.left+view.width &&
  view.thumb[1]>=view.top && view.thumb[1]<=view.top+view.height
 const send=(type,p)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p?[{x:p[0],y:p[1],id:1}]:[]})
 const at=(from,to,ratio)=>[from[0]+(to[0]-from[0])*ratio,from[1]+(to[1]-from[1])*ratio]
 const moveTo=async(from,to,steps=12)=>{
  for(let i=1;i<=steps;i++){
   await send('touchMove',at(from,to,i/steps))
   await new Promise(r=>setTimeout(r,23))
  }
 }
 async function partial(){
  const start=await light(),p=start.thumb
  assert.equal(start.value,0)
  await send('touchStart',p)
  const q=[p[0]+(start.width-start.height)*.46,p[1]]
  await moveTo(p,q)
  await afterFrame()
  const face=await light()
  assert(face.value>=39&&face.value<50&&face.state==='idle',JSON.stringify(face))
  return {start,p,q,old:face}
 }
 try{
  for(const variant of ['lift','tiny-next-move']){
   await refresh();await afterFrame()
   const gesture=await partial()
   await resize(142)
   await afterFrame()
   const resized=await light()
   const pointer=(await read()).pointers.find(e=>e[0]==='pointerdown').at(-1)
   const capture=await control.evaluate((el,id)=>el.hasPointerCapture(id),pointer)
   assert(resized.width<gesture.start.width-100)
   assert(insideTrack(resized),'The thumb remains within the measured rail during the reset')
   const ordinary=await read()
   assert.equal(ordinary.jobs,0,'Resize by itself must not send a request')
   if(variant==='tiny-next-move'){await send('touchMove',[gesture.q[0]+2,gesture.q[1]]);await afterFrame()}
   const beforeLift=await read()
   await send('touchEnd')
   await afterFrame()
   const after=await light(),trace=await read()
   assert(trace.pointers.some(e=>e[0]==='pointerup'&&e[1]&&e[2]==='touch'))
   assert(trace.pointers.some(e=>e[0]==='lostpointercapture'&&e[1]&&e[2]==='touch'))
   if(variant==='tiny-next-move')assert(trace.pointers.some(e=>e[0]==='pointermove'&&e[3]>gesture.q[0]+1))
   await control.evaluate(el=>el.click())
   await afterFrame()
   const afterClick=await read()
   assert(afterClick.pointers.some(e=>e[0]==='click'&&!e[1]),'Do not turn a compatibility click into a slide')
   console.log(JSON.stringify({variant,beforeResize:gesture.old,afterResize:resized,capture,beforeLift:beforeLift.requests.length,after,
    requests:afterClick.requests,events:afterClick.pointers.slice(-4)}))
   if(capture || beforeLift.requests.length || afterClick.requests.length || after.state!=='idle' || after.value!==0 ||
    resized.value>gesture.old.value+1 || resized.min!==0 || resized.max!==100 || resized.cursor)
    discrepancies.push({variant,capture,before:gesture.old.value,resized:resized.value,requests:afterClick.requests,actual:after})
  }
  await refresh();await afterFrame()
  const start=await light(),origin=start.thumb
  const oldScroll=(await read()).scroll
  await send('touchStart',origin)
  const q=[origin[0]+3,origin[1]]
  await moveTo(origin,q,5)
  await moveTo(q,[q[0],q[1]-124])
  await send('touchEnd')
  await afterFrame()
  const afterPan=await read()
  assert(afterPan.scroll>oldScroll+20,'The scroll container took the trusted vertical gesture')
  assert(afterPan.pointers.some(([kind,trust,type])=>kind==='pointercancel'&&trust&&type==='touch'))
  assert.deepEqual(afterPan.requests,[])
  assert.equal((await light()).value,0)
  console.log('Native vertical scroll interruption',oldScroll,afterPan.scroll)

  await page.locator('#scroll-pane').evaluate(el=>el.scrollTop=18)
  await resize(142);await afterFrame()
  const restored=await light()
  const fresh=restored.thumb
  await send('touchStart',fresh)
  await moveTo(fresh,[restored.left+restored.width-2,fresh[1]],10)
  await afterFrame()
  assert.equal((await read()).requests.length,1,'Fresh full gesture confirms before lift')
  assert.equal((await light()).state,'pending')
  assert.equal((await light()).busy,'true')
  await resize(275)
  await send('touchEnd')
  await afterFrame()
  assert.deepEqual((await read()).requests,[[true,[['fixture','local confirmation']]]])
  await page.evaluate(()=>window.confirmGeometry.finish())
  assert.equal((await light()).state,'success')
  assert.equal((await read()).requests.length,1,'Geometry changes after acceptance may not duplicate or erase the request')
  // Stay below the wrapper's width cap both with and without the site's CSS reset.
  // A real border-box resize can preserve the usable travel. It is not a cancellation.
  await refresh();await resize(270,'sm');await afterFrame()
  const fitting=await partial()
  await resize(278,'md');await afterFrame()
  const sameTravel=await light()
  assert.notEqual(sameTravel.width,fitting.start.width)
  assert.notEqual(sameTravel.height,fitting.start.height)
  assert.equal(sameTravel.width-sameTravel.height,fitting.start.width-fitting.start.height)
  assert.deepEqual([sameTravel.value,sameTravel.cursor], [fitting.old.value,'grabbing'])
  await moveTo(fitting.q,[sameTravel.left+sameTravel.width-2,fitting.q[1]],10)
  await send('touchEnd');await afterFrame()
  assert.equal((await read()).requests.length,1,'No-op travel changes retain a deliberately completed gesture')
  console.log('Border-box size changed, usable travel unchanged:',sameTravel.width-sameTravel.height,
   `(${fitting.start.width}×${fitting.start.height} → ${sameTravel.width}×${sameTravel.height})`)

  await refresh();await afterFrame()
  const disabled=await partial()
  await page.evaluate(()=>window.confirmGeometry.disable(true))
  await page.evaluate(()=>window.confirmGeometry.disable(false))
  await send('touchMove',[disabled.start.left+disabled.start.width-2,disabled.q[1]])
  await send('touchEnd')
  await afterFrame()
  assert.equal((await light()).value,0)
  assert.deepEqual((await read()).requests,[],'Quick re-enable cannot revive a canceled touch')

  await refresh();await afterFrame()
  await control.press('ArrowRight')
  await afterFrame()
  assert.equal((await light()).value,10)
  await resize(142);await afterFrame()
  const keyboard=await light()
  assert.deepEqual([keyboard.min,keyboard.max,keyboard.value,keyboard.focused,keyboard.state],[0,100,10,true,'idle'])
  assert.equal((await read()).requests.length,0)
  await page.keyboard.press('Home')
  await afterFrame()
  assert.equal((await light()).value,0)
  await page.keyboard.down('Space')
  try{
   await new Promise(r=>setTimeout(r,180))
   await resize(215)
   await page.waitForFunction(()=>window.confirmGeometry.read().requests.length===1)
   assert.equal((await light()).state,'pending')
  }finally{await page.keyboard.up('Space')}
  assert.equal((await read()).requests.length,1,'A deliberately continued keyboard hold still confirms after resizing')
 }finally{await cdp.detach()}
},{hasTouch:true,viewport:{width:320,height:360}})
assert.deepEqual(discrepancies,[],'An unfinished touch cannot become deliberate confirmation solely because its track changed width')
console.log('PASS: real partial touch resize and scroll cancellation, fresh full touch, completed async request, and keyboard/ARIA')
