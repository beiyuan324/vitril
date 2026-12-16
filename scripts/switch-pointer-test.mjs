import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/form-controls.mjs',async page=>{
 const toggle=page.getByRole('switch',{name:'Sound',exact:true})
 const caption=page.locator('label').filter({hasText:'Device sound'})
 const set=patch=>page.evaluate(patch=>controls.set(patch),patch)
 const cdp=await page.context().newCDPSession(page)
 const state=async on=>{
  const actual=await page.evaluate(()=>controls.read())
  assert.equal(actual.sound,on)
  assert.equal(actual.form.sound,on?'on':undefined)
  assert.equal(await toggle.getAttribute('aria-checked'),String(on))
 }
 await toggle.evaluate(el=>{
  window.soundStarts=[]
  window.soundClicks=[]
  el.addEventListener('pointerdown',event=>soundStarts.push(event.isTrusted))
  el.addEventListener('click',event=>soundClicks.push({trusted:event.isTrusted,detail:event.detail}))
 })
 const counts=()=>page.evaluate(()=>[soundStarts.length,soundClicks.slice()])
 const begin=async()=>{
  const rect=await toggle.boundingBox()
  assert(rect)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:rect.x+rect.width/2,y:rect.y+rect.height/2}]})
 }
 const finish=type=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[]})
 const label=touch=>touch?caption.tap():caption.click()
 // A tap's delayed :active release can otherwise cancel native Space
 // activation between keydown and keyup (also on a plain HTML button).
 const spaceAfterLabel=async()=>{
  await page.waitForFunction(()=>!document.querySelector('label:active'))
  const [,before]=await counts()
  await toggle.press('Space')
  assert.deepEqual((await counts())[1].slice(before.length),[{trusted:true,detail:0}])
  await state(false)
 }
 const labelAfter=async (on,touch)=>{
  const [starts,clicks]=await counts()
  await label(touch)
  const [after,actions]=await counts()
  assert.equal(after,starts,'A label activates its button without starting another drag')
  assert.deepEqual(actions.slice(clicks.length),[{trusted:true,detail:1}])
  await state(on)
 }
 for(const touch of [true,false]){
  const [starts,clicks]=await counts()
  await begin()
  await finish('touchCancel')
  assert.deepEqual(await counts(),[starts+1,clicks])
  await state(false)
  await labelAfter(true,touch)
  await spaceAfterLabel()
 }
 // Locking during a press may still be followed by its native synthesized
 // click. Reject the old contact, but not a new activation via the label.
 await begin()
 await set({disabled:true});await set({disabled:false})
 await finish('touchEnd')
 await state(false)
 await labelAfter(true,true)
 await toggle.tap();await state(false)
 await labelAfter(true,true)
 await labelAfter(false,false)
 // Native HTML labels can also be associated outside the component.
 await toggle.evaluate(el=>{
  const label=document.createElement('label')
  label.id='external-sound-label'
  label.htmlFor=el.id
  label.textContent='External sound label'
  el.parentElement.after(label)
 })
 const external=page.locator('#external-sound-label')
 assert(await external.evaluate(el=>el.control?.matches('[role=switch]')))
 await begin();await finish('touchCancel');await state(false)
 await external.tap();await state(true)
 await spaceAfterLabel()
 await cdp.detach()
},{hasTouch:true})
console.log('PASS: a new label touch or mouse press survives cancelled contacts without reviving the old touch or double-toggling with Space')
