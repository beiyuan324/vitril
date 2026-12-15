import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/input-edges.mjs',async page=>{
 const c=page.locator('[aria-roledescription=carousel]')
 const view=c.locator(':scope > [tabindex="0"]')
 const read=()=>page.evaluate(()=>edges.snapshot())
 const check=async (index,turns)=>{
  const state=await read()
  assert.equal(state.index,index)
  assert.deepEqual(state.turns,turns)
  assert.equal(await c.locator('[aria-checked=true]').getAttribute('aria-label'),'Card '+(index+1))
  const closest=await view.evaluate(el=>{
   const offsets=Array.from(el.children,node=>Math.abs(node.offsetLeft+node.offsetWidth/2-el.clientWidth/2-el.scrollLeft))
   return offsets.indexOf(Math.min(...offsets))
  })
  assert.equal(closest,index,'The selected slide must also be the visible one')
 }
 await view.evaluate(el=>{
  el.scrollIntoView({block:'center',behavior:'instant'})
  window.resizeDeck=wide=>document.querySelector('form').style.width=wide?'960px':'380px'
  window.turn=async()=>{
   probe.started=performance.now()
   await edges.change({index:probe.count-1})
  }
  // Always use the browser's own events. For compatibility cases only,
  // present an epoch-based timestamp, or an unavailable timestamp.
  el.addEventListener('scrollend',e=>{
   if(!window.probe)return
   const {format,ends}=probe
   const raw=e.timeStamp
   if(format==='epoch')Object.defineProperty(e,'timeStamp',{value:performance.timeOrigin+raw})
   if(format==='zero'||format==='missing')Object.defineProperty(e,'timeStamp',{value:format==='zero'?0:undefined})
   ends.push({raw,delivered:performance.now(),trusted:e.isTrusted,x:el.scrollLeft,width:el.clientWidth})
  },{capture:true})
 })
 const reflow=async()=>{
  await page.waitForFunction(()=>{
   const el=document.querySelector('[aria-roledescription=carousel]').firstElementChild
   return el.scrollLeft>0&&el.scrollLeft<el.scrollWidth-el.clientWidth
  })
  await page.evaluate(()=>resizeDeck(true))
 }
 for(const [late,format,count] of [[true,'native',4],[false,'native',5],[true,'epoch',4],[false,'zero',5],[false,'missing',4]]){
  await page.evaluate(async({late,format,count})=>{
   resizeDeck(false)
   window.probe={count,format,ends:[]}
   // Replacing the list snaps to zero. Starting the next turn in the same
   // task puts the old native scrollend in the queue behind the new turn.
   await edges.change({ids:Array.from({length:count},(_,i)=>1+i),index:0,clearTurns:true})
   if(late)await turn()
  },{late,format,count})
  if(!late){
   await page.waitForFunction(()=>probe.ends.length>0)
   await page.evaluate(()=>turn())
  }
  await reflow()
  await page.waitForFunction(()=>probe.ends.some(e=>e.x>0&&e.width===940))
  await page.waitForTimeout(155) // include the normal post-scroll debounce
  const {started,ends}=await page.evaluate(()=>probe)
  assert(ends.every(e=>e.trusted))
  assert(ends[0].raw<=started,'The instant event predates the smooth turn')
  assert(late?ends[0].delivered>=started:ends[0].delivered<=started)
  assert(ends.at(-1).raw>=started,'The new turn also reached its native scrollend')
  await check(count-1,[])
 }
 await page.evaluate(()=>window.probe=null)
 const session=await page.context().newCDPSession(page)
 for(const method of ['wheel','touch']){
  await page.evaluate(async()=>{
   resizeDeck(false)
   await edges.change({ids:[1,2,3,4,5],index:0,clearTurns:true})
  })
  await view.focus()
  const box=await view.boundingBox()
  const y=box.y+box.height*.3
  await page.mouse.move(box.x+80,y)
  await page.keyboard.press('End')
  await reflow()
  if(method==='wheel')await page.mouse.wheel(-1800,0)
  else {
   const touch=(type,x)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x:box.x+x,y}]:[]})
   await touch('touchStart',80)
   for(const x of [160,240,360,520,700,870])await touch('touchMove',x)
   await touch('touchEnd')
  }
  await page.waitForFunction(()=>edges.snapshot().turns.length>=2)
  await page.waitForTimeout(350) // include the native-pan fallback
  const {index}=await read()
  assert.notEqual(index,4,method+' should take over the smooth turn')
  await check(index,[4,index])
 }
 await session.detach()
 console.log('PASS: queued and prior native ends, epoch/absent timestamps, wheel and touch takeover')
},{viewport:{width:1100,height:1000},hasTouch:true,reducedMotion:'no-preference'})
