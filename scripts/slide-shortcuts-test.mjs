import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/slide-shortcuts.mjs',async page=>{
 const slide=page.getByRole('slider',{name:'Confirm request'})
 const set=patch=>page.evaluate(patch=>confirmAudit.set(patch),patch)
 const read=()=>page.evaluate(()=>confirmAudit.read())
 const clear=()=>page.evaluate(()=>confirmAudit.clear())
 const settle=fail=>page.evaluate(fail=>confirmAudit.settle(fail),fail)
 const key=name=>page.keyboard.press(name)
 const focused=()=>slide.evaluate(el=>el===document.activeElement)
 const run=ms=>page.clock.runFor(ms)
 const start=new Date('2030-01-01T00:00:00Z')
 await page.clock.install({time:start})
 await page.clock.pauseAt(new Date(start.getTime()+60000))
 async function phase(expected,title){
  assert.equal(await slide.getAttribute('data-state'),expected,title)
 }
 async function empty(title){
  assert.deepEqual((await read()).requests,[],title)
  await phase('idle',title)
  assert.equal(await slide.getAttribute('aria-valuenow'),'0',title)
 }
 await slide.focus()
 for(const [combo,modifiers] of [['Control+End',[true,false,false]],['Meta+End',[false,true,false]],['Alt+End',[false,false,true]]]){
  await key(combo);await run(100)
  await empty(combo+' is not a deliberate confirmation')
  assert.deepEqual((await read()).keys.at(-1),[true,...modifiers,false])
 }
 await set({capture:true})
 await key('End');await run(100)
 await empty('A handled shortcut must not submit the form')
 assert.deepEqual((await read()).keys.at(-1),[true,false,false,false,true])
 await set({capture:false})
 await slide.focus()
 assert(await focused())
 await page.keyboard.down('Space')
 await run(220)
 await set({disabled:true});await set({disabled:false})
 await run(1000);await page.keyboard.up('Space')
 await empty('A quick re-enable cannot restore a cancelled hold')
 await page.locator('#after').focus()
 await slide.focus()
 await page.keyboard.down('Enter')
 await run(220)
 await page.locator('#after').focus()
 await run(1000);await page.keyboard.up('Enter')
 await empty('Focus loss cancels the held keyboard action')
 await slide.focus()
 await key('End');await run(100)
 await phase('pending','Plain End still starts the request')
 assert(await focused())
 assert.deepEqual((await read()).requests,[{record:'local fixture'}])
 assert.equal(await slide.getAttribute('aria-busy'),'true')
 await key('End');await key('Control+End');await run(200)
 assert.equal((await read()).requests.length,1,'Pending confirmation stays single')
 await settle(true);await run(40)
 await phase('idle')
 assert.equal(await slide.locator('[role=status]').textContent(),'Retry manually')
 await clear()
 await slide.focus()
 await page.keyboard.down('Space')
 await run(950)
 await page.keyboard.up('Space')
 await phase('pending')
 assert.deepEqual((await read()).requests,[{record:'local fixture'}])
 await settle(false);await phase('success')
 await run(260);await phase('idle')
 assert.equal(await slide.getAttribute('aria-busy'),'false')

 const cdp=await page.context().newCDPSession(page)
 const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
 async function endpoints(){
  await slide.scrollIntoViewIfNeeded()
  const thumb=await slide.locator('[data-glass-slide="thumb"]').boundingBox(),track=await slide.boundingBox()
  assert(thumb&&track)
  const left={x:thumb.x+thumb.width/2,y:thumb.y+thumb.height/2}
  return [left,{x:track.x+track.width-3,y:left.y},{x:track.x+track.width*.52,y:left.y}]
 }
 await clear();await run(50)
 const [startTouch,,middleTouch]=await endpoints()
 await touch('touchStart',startTouch);await touch('touchMove',middleTouch)
 await run(100)
 await touch('touchCancel');await run(100)
 await empty('A partial cancelled contact cannot submit')

 for(const input of ['mouse','touch']){
  const [begin,end]=await endpoints()
  if(input==='mouse'){
   await page.mouse.move(begin.x,begin.y);await page.mouse.down()
   await page.mouse.move(end.x,end.y,{steps:5});await page.mouse.up()
  }else{
   await touch('touchStart',begin);await touch('touchMove',end);await touch('touchEnd')
  }
  await run(100)
  await phase('pending',input+' completes exactly once')
  assert.deepEqual((await read()).requests,[{record:'local fixture'}])
  await settle(false);await run(280)
  await phase('idle',input+' settled')
  await clear()
 }
 await cdp.detach()
},{hasTouch:true,viewport:{width:600,height:650},reducedMotion:'reduce'})
console.log('PASS: modified and intercepted shortcuts never submit; Enter/Space cancellation and deliberate form confirmation remain intact')
