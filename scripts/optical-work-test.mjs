import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {checkComponentPage} from './component-test-page.mjs'

const digest=data=>createHash('sha256').update(data).digest('hex').slice(0,16)
const start={sw:false,check:false,level:21,bare:18}
const end={sw:true,check:true,level:67,bare:82}

await checkComponentPage('scripts/fixtures/optical-work.mjs',async page=>{
 await page.evaluate(()=>{
  // Harness waiting uses the original clock, never the measured callback path.
  const native=requestAnimationFrame,cancel=cancelAnimationFrame,pending=new Set()
  let counts,first
  const reset=()=>{counts={raf:0,rect:0,width:0,draws:0,copies:0};first=null}
  reset()
  window.requestAnimationFrame=fn=>{
   const id=native(t=>{pending.delete(id);counts.raf++;fn(t)})
   pending.add(id)
   return id
  }
  window.cancelAnimationFrame=id=>{pending.delete(id);cancel(id)}
  const rect=Element.prototype.getBoundingClientRect
  const width=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'offsetWidth')
  const control=el=>el.matches('canvas,[role=slider],[role=switch],[role=checkbox]')
  Element.prototype.getBoundingClientRect=function(){
   if(control(this))counts.rect++
   return rect.call(this)
  }
  Object.defineProperty(HTMLElement.prototype,'offsetWidth',{...width,get(){
   if(control(this))counts.width++
   return width.get.call(this)
  }})
  const draw=WebGL2RenderingContext.prototype.drawArrays
  WebGL2RenderingContext.prototype.drawArrays=function(...args){counts.draws++;return draw.apply(this,args)}
  const copy=CanvasRenderingContext2D.prototype.drawImage
  CanvasRenderingContext2D.prototype.drawImage=function(...args){
   const result=copy.apply(this,args)
   if(this.canvas.isConnected){
    counts.copies++
    if(first&&!first.has(this.canvas))first.set(this.canvas,this.canvas.toDataURL())
   }
   return result
  }
  window.probe={
   reset,
   sample:()=>({...counts,pending:pending.size}),
   arm:()=>{first=new Map()},
   images:(i,initial)=>Array.from(document.querySelectorAll('#group'+i+' canvas'),el=>initial?first.get(el):el.toDataURL()),
   scroll:i=>scrollTo({top:i<0?document.body.scrollHeight:document.getElementById('group'+i).offsetTop,behavior:'instant'}),
   frame:()=>new Promise(native),
   async settle(){
    let quiet=0
    for(let i=0;i<220;i++){
     await new Promise(native)
     quiet=pending.size?0:quiet+1
     if(quiet>=5)return
    }
    throw Error('controls did not settle')
   },
  }
 })
 const reset=()=>page.evaluate(()=>window.probe.reset())
 const settle=()=>page.evaluate(()=>window.probe.settle())
 const sample=()=>page.evaluate(()=>window.probe.sample())
 const set=(...args)=>page.evaluate(args=>window.quartets.set(...args),args)
 const scroll=async i=>{
  await page.evaluate(i=>window.probe.scroll(i),i)
  await settle()
  const exposed=await page.evaluate(()=>[...new Set([...document.querySelectorAll('canvas,[role=slider],[role=switch],[role=checkbox]')].filter(el=>{
   const r=el.getBoundingClientRect()
   return r.top<innerHeight&&r.bottom>0
  }).map(el=>el.closest('section').id))])
  assert.deepEqual(exposed,i<0?[]:['group'+i])
 }
 const images=async (i,initial=false)=>(await page.evaluate(args=>window.probe.images(...args),[i,initial])).map(digest)
 const picture=async()=>digest(await page.screenshot({clip:{x:0,y:0,width:420,height:340},animations:'disabled'}))
 const check=async (expected,ids=[0,1,2,3,4,5])=>{
  const observed=await page.evaluate(ids=>{
   const form=new FormData(document.querySelector('form'))
   return ids.map(i=>{
    const row=document.getElementById('group'+i)
    const attr=(role,name)=>row.querySelector('[role='+role+']').getAttribute(name)
    return [
     attr('switch','aria-checked'),attr('checkbox','aria-checked'),
     ...[...row.querySelectorAll('[role=slider]')].map(el=>el.getAttribute('aria-valuenow')),
     row.querySelector('[data-vitril-counter]').textContent,
     ...['sw','check','level','bare'].map(key=>form.get(key+i)),
    ]
   })
  },ids)
  const {sw,check,level,bare}=expected
  for(const values of observed)assert.deepEqual(values,[String(sw),String(check),String(level),String(bare),String(level),sw?'on':null,check?'on':null,String(level),String(bare)])
 }
 const reduced=reduce=>page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'})
 const samples=[]
 for(const profile of ['performance','optical']){
  const optical=profile==='optical'
  const result={profile}
  await reduced(true)
  await page.evaluate(()=>{scrollTo(0,0);document.documentElement.dataset.theme='light'})
  await reset()
  await page.evaluate(args=>window.quartets.mount(...args),[profile,start])
  if(optical)await page.waitForFunction(()=>window.probe.sample().copies>=4)
  await scroll(0)
  assert.equal(await page.locator('canvas').count(),optical?24:0)
  await check(start)
  const original=await images(0)
  await set(end);await settle()
  const fresh=await images(0)
  if(optical)for(const [i,hash] of fresh.entries())assert.notEqual(hash,original[i],'The visible canvas must reflect its model')
  const reference=await picture()
  await set(start);await settle()
  if(optical){
   await page.mouse.move(300,360)
   await settle()
   result.lit=await images(0)
   await page.mouse.move(-4,-4);await settle()
  }
  await reduced(false)
  await scroll(-1)
  await reset()
  await page.mouse.move(300,360)
  await settle()
  result.hiddenPointer=await sample()
  if(optical){
   await reset()
   await page.evaluate(()=>window.probe.arm())
   await scroll(0)
   result.relit=await images(0,true)
   assert.deepEqual(await images(0),result.lit)
   await scroll(-1)
  }
  await reduced(true)
  await page.mouse.move(-4,-4)
  await settle()
  await reduced(false)
  result.hidden={}
  const expected={...start}
  for(const [key,value] of Object.entries(end)){
   await reset()
   await set({[key]:value})
   await settle()
   const work=result.hidden[key]=await sample()
   assert.equal(work.rect+work.width+work.draws+work.copies+work.pending,0)
   expected[key]=value
   await check(expected)
  }
  await reset()
  await page.evaluate(async ([a,b])=>{
   for(let i=0;i<12;i++){
    await window.quartets.set(i%2?b:a)
    await window.probe.frame()
   }
  },[start,end])
  await settle()
  result.overlap=await sample()
  await check(end)
  await reset()
  await page.evaluate(()=>window.probe.arm())
  await scroll(0)
  if(optical){
   assert.deepEqual(await images(0,true),fresh,'First copy on return must be current')
   assert.deepEqual(await images(0),fresh)
  }
  result.images=fresh
  result.direct=reference
  result.restored=await picture()
  await reset()
  await set(start,1)
  await settle()
  result.siblings=await sample()
  await check(start,[1,2,3,4,5]);await check(end,[0])
  await reset()
  await set({bare:46},0,1)
  await settle()
  result.shown=await sample()
  if(optical)assert.ok(result.shown.draws>1&&result.shown.copies>1,'Visible knob must still animate')
  await check({...end,bare:46},[0])
  await page.evaluate(async value=>{
   await window.quartets.set(value)
   await window.probe.frame();await window.probe.frame()
   window.probe.scroll(-1)
  },start)
  await settle()
  await check(start)
  await scroll(0)
  if(optical)assert.deepEqual(await images(0),original,'Exit during movement must not freeze a half-transition')
  await reduced(true)
  await scroll(-1)
  await reset()
  await set(end)
  await settle()
  result.reduced=await sample()
  await page.evaluate(()=>{document.documentElement.dataset.theme='dark';document.querySelector('form').style.width='260px'})
  await settle()
  await scroll(3)
  await check(end)
  if(optical){
   const latest=await images(3)
   await set(start,3,4);await settle()
   await set(end,3,4);await settle()
   assert.deepEqual(await images(3),latest,'A hidden theme and track resize must be used upon reveal')
  }
  await page.evaluate(()=>{document.documentElement.dataset.theme='light';document.querySelector('form').style.width='310px'})
  await set(start)
  await scroll(0)
  // Losing focus before Space is released cannot activate a hidden row.
  const group=page.locator('#group0')
  await reduced(false)
  await group.getByRole('checkbox').focus()
  await page.keyboard.down('Space')
  await page.evaluate(()=>window.probe.frame())
  await scroll(-1)
  await page.evaluate(()=>document.activeElement.blur())
  await page.keyboard.up('Space')
  await settle()
  await scroll(0)
  await check(start)
  if(optical)assert.deepEqual(await images(0),original)
  // A captured drag finishes offscreen, then restores to the committed value.
  await reduced(true)
  const dragged={...start}
  for(const [key,el] of [['sw',group.getByRole('switch')],['level',group.getByRole('slider').first()],['bare',group.getByRole('slider').last()]]){
   const box=await el.boundingBox()
   const x=box.x+(key==='sw'?.25:start[key]/100)*box.width
   const y=box.y+box.height/2
   await page.mouse.move(x,y)
   await page.mouse.down()
   await page.mouse.move(x+(key==='sw'?28:box.width*.2),y,{steps:3})
   await scroll(-1)
   await page.mouse.up()
   // Cursor light deliberately retains its previous angle over a centred
   // knob. Compare pixels from the same unambiguous lighting direction.
   await page.mouse.move(405,390)
   await settle()
   dragged[key]=key==='sw'?true:start[key]+20
   await check(dragged,[0])
   await scroll(0)
   if(optical){
    const committed=await images(0)
    await set(start,0,1);await settle()
    await set(dragged,0,1);await settle()
    assert.deepEqual(await images(0),committed,'No stale lens after release: '+key)
   }
  }
  await page.mouse.move(-4,-4)
  await settle()
  await reduced(false)
  await page.evaluate(async value=>{
   await window.quartets.set(value)
   await window.probe.frame()
   window.quartets.unmount()
  },end)
  await settle()
  assert.equal(await page.locator('canvas').count(),0)
  await reset()
  await page.mouse.move(100,100)
  await settle()
  result.disposed=await sample()
  samples.push(result)
  console.log(JSON.stringify(result))
 }
 // Cold-remount the controls, hand focus to another app, then drag its
 // slider while hiding and tearing down the first app's entire view set.
 await reduced(true)
 await page.evaluate(async start=>{
  await window.quartets.mount('optical',start)
  window.quartets.mountPeer()
 },start)
 const peer=page.locator('#peer')
 const live=peer.getByRole('slider')
 const button=peer.getByRole('button')
 const waitForControls=async()=>page.waitForFunction(()=>document.querySelectorAll('form canvas').length===24&&!!document.querySelector('#peer [data-glass-ready] canvas'))
 await waitForControls()
 await page.locator('#group0').getByRole('switch').focus()
 await page.keyboard.down('Space')
 await live.focus()
 await page.keyboard.up('Space')
 await check(start)
 await page.keyboard.press('ArrowRight')
 assert.equal(await live.getAttribute('aria-valuenow'),'41')
 await settle()
 const box=await live.boundingBox()
 const image=()=>live.locator('canvas').evaluate(el=>el.toDataURL())
 const before=await image()
 const drag=percent=>page.mouse.move(box.x+box.width*percent/100,box.y+box.height/2,{steps:3})
 await drag(41)
 await page.mouse.down()
 await drag(46)
 await page.evaluate(()=>window.probe.scroll(-1))
 await settle()
 await set(end)
 await drag(51)
 assert.equal(await live.getAttribute('aria-valuenow'),'51')
 await page.evaluate(()=>window.quartets.unmount())
 await drag(61)
 await page.mouse.up()
 await settle()
 assert.equal(await live.getAttribute('aria-valuenow'),'61')
 assert.notEqual(digest(await image()),digest(before))
 assert.equal(await page.locator('form canvas').count(),0)
 await button.click()
 await page.waitForFunction(()=>document.querySelector('#peer [data-glass-ready] canvas')&&document.querySelector('#peer button').textContent.includes('Test 1'))
 await page.evaluate(async value=>{
  await window.quartets.mount('optical',value)
  window.probe.scroll(0)
 },end)
 await waitForControls()
 await check(end)
 await page.evaluate(()=>window.quartets.removePeer())
 await settle()
 await reset()
 await set(start,0,1)
 await settle()
 await check(start,[0])
 assert.ok((await sample()).copies>=4,'Removing the peer must leave the original four visible canvases live')
 await page.evaluate(()=>window.quartets.unmount())
 await settle()
 assert.equal(await page.locator('canvas').count(),0)
 for(const result of samples){
  assert.deepEqual(result.relit,result.lit,'First visible pixels must include the current cursor light')
  assert.equal(result.direct,result.restored,'Static and restored visible snapshots must match')
  for(const work of [...Object.values(result.hidden),result.overlap,result.siblings,result.reduced,result.hiddenPointer,result.disposed]){
   assert.equal(work.rect+work.width+work.draws+work.copies+work.pending,0)
   assert.equal(work.raf,0,'No unseen spring frames: '+result.profile)
  }
 }
 console.log('PASS: 24 CSS and optical controls, hidden/mixed changes, restored pixels, focus, drag, resize, reduced motion and teardown.')
},{viewport:{width:420,height:420}})
