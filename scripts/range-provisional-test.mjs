import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/range-provisional.mjs',async page=>{
 const controlled=page.getByRole('slider',{name:'Controlled brightness'})
 const internal=page.getByRole('slider',{name:'Internal brightness'})
 const set=patch=>page.evaluate(patch=>provisional.set(patch),patch)
 const read=()=>page.evaluate(()=>provisional.read())
 const clear=()=>page.evaluate(()=>provisional.clear())
 const name=target=>target===controlled?'brightness':'plain'
 const cdp=await page.context().newCDPSession(page)
 let contact
 async function begin(target,part){
  const box=await target.boundingBox()
  assert(box)
  contact={x:box.x+box.width*part,y:box.y+box.height/2}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[contact]})
 }
 const finish=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[]})
 const move=(dx,dy)=>cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:contact.x+dx,y:contact.y+dy}]})
 async function value(target,v){
  const actual=await read()
  assert.equal(await target.getAttribute('aria-valuenow'),String(v))
  assert.equal(actual.form[name(target)],String(v))
  if(target===controlled)assert.equal(actual.value,v)
 }
 async function fresh(extra={}){
  await set({v:50,min:0,max:100,step:1,mode:'accept',...extra})
  await clear()
 }
 for(const target of [controlled,internal]){
  await begin(target,.84);await value(target,84)
  await finish('touchCancel');await value(target,50)
  for(const [part,v] of [[.21,21],[.77,77],[.39,39]]){
   await begin(target,part);await finish('touchEnd');await value(target,v)
  }
  await begin(target,.84);await value(target,84)
  await move(-38,0)
  const moved=Number(await target.getAttribute('aria-valuenow'))
  assert(moved>70&&moved<84)
  await finish('touchCancel');await value(target,moved)
 }
 // The pointer can undo its own tentative track jump, not a newer
 // controlled write or an intentional keyboard update.
 for(const external of ['preset','keyboard','bounds','veto','pointer-jitter','keys-back-to-guess']){
  await fresh({mode:external==='veto'?'veto':'accept'})
  await begin(controlled,.84)
  await value(controlled,external==='veto'?50:84)
  if(external==='preset'||external==='pointer-jitter')await set({v:25})
  if(external==='bounds')await set({min:0,max:40,step:5,v:15})
  if(external==='keyboard'||external==='keys-back-to-guess')await page.keyboard.press('ArrowLeft')
  if(external==='keys-back-to-guess')await page.keyboard.press('ArrowRight')
  if(external==='pointer-jitter')await move(1,0)
  const before=await read()
  await finish('touchCancel')
  const expected={preset:25,keyboard:83,bounds:15,veto:50,'pointer-jitter':25,'keys-back-to-guess':84}[external]
  await value(controlled,expected)
  if(external==='veto')assert.deepEqual((await read()).changes,[...before.changes,50])
  else if(external!=='pointer-jitter')assert.deepEqual((await read()).changes,before.changes)
 }
 const resolve=index=>page.evaluate(index=>provisional.resolve(index),index)
 for(const applied of [false,true]){
  await fresh({mode:'defer'})
  await begin(controlled,.84);await value(controlled,50)
  if(applied){await resolve(0);await value(controlled,84)}
  await finish('touchCancel')
  assert.deepEqual((await read()).changes,[84,50])
  if(!applied){
   await resolve(0);await value(controlled,84)
  }
  await resolve(0);await value(controlled,50)
 }
 await fresh()
 // The replacement gesture after each cancellation still takes effect.
 await begin(controlled,.32);await finish('touchEnd');await value(controlled,32)
 await controlled.press('End');await value(controlled,100)
 await cdp.detach()
},{hasTouch:true,viewport:{width:600,height:650}})
console.log('PASS: rapid controlled/internal slider gestures, current parent and key ownership, and touch takeover preserve FormData')
