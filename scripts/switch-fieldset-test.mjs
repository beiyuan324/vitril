import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/switch-fieldset.mjs',async page=>{
 const glass=page.getByRole('switch',{name:'Glass nested'})
 const native=page.getByRole('switch',{name:'Native nested'})
 const items=[glass,native]
 const before=page.locator('#before'),after=page.locator('#after')
 const labels=['#glass-label','#native-label'].map(id=>page.locator(id))
 const set=patch=>page.evaluate(patch=>nestedSwitches.set(patch),patch)
 const clear=()=>page.evaluate(()=>nestedSwitches.clear())
 const read=()=>page.evaluate(()=>nestedSwitches.read())
 const key=name=>page.keyboard.press(name)
 const cdp=await page.context().newCDPSession(page)
 const focus=el=>el.evaluate(node=>node===document.activeElement)
 async function flags(disabled){
  for(const target of items)assert.equal(await target.evaluate(el=>el.matches(':disabled')),disabled)
 }
 async function state(values,form,changes){
  assert.deepEqual(await read(),{values,form,changes})
  for(const [i,control] of items.entries())assert.equal(await control.getAttribute('aria-checked'),String(values[i]))
 }
 async function begin(target){
  const box=await target.boundingBox()
  assert(box)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2}]})
 }
 const release=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await flags(false)
 const original=await glass.elementHandle()
 await before.press('Tab');assert(await focus(glass))
 await key('Space');await key('Tab');assert(await focus(native))
 await key('Space')
 await state([true,true],{glass:'on',native:'on'},[['glass',true],['native',true]])
 await clear()

 // Both controls remain mounted. Once this is the second legend, the
 // fieldset blocks their existing values from submitting or changing.
 await set({earlier:true})
 await flags(true);assert(await original.evaluate(el=>el===document.querySelector('[aria-label="Glass nested"]')))
 await before.press('Tab');assert(await focus(after))
 for(const target of items){await begin(target);await release()}
 await state([true,true],{},[])
 for(const label of labels){await begin(label);await release()}
 await state([true,true],{},[])
 await set({earlier:false})
 await flags(false)
 await state([true,true],{glass:'on',native:'on'},[])
 for(const label of labels)await label.tap()
 await state([false,false],{},[['glass',false],['native',false]])
 await clear()

 // Starting from an already-disabled second legend must not latch the
 // old explicit disabled attribute after the first legend changes.
 await set({shown:false,earlier:true});await set({shown:true})
 await flags(true)
 assert(!(await original.evaluate(el=>el.isConnected)))
 await set({earlier:false});await flags(false)
 await before.press('Tab');assert(await focus(glass))
 await key('Space')
 await state([true,false],{glass:'on'},[['glass',true]])
 await clear()

 // If the first legend exemption disappears mid-contact, merely becoming
 // allowed again before release cannot turn that old press into input.
 await begin(glass);await set({earlier:true});await flags(true)
 await set({earlier:false});await flags(false);await release()
 await state([true,false],{glass:'on'},[])
 await labels[0].tap()
 await state([false,false],{},[['glass',false]])
 await clear()

 // An outer disabled fieldset still applies even when this is the first
 // legend of a nested fieldset. Clearing it restores both bindings.
 await set({outer:true});await flags(true)
 for(const target of items){await begin(target);await release()}
 await before.press('Tab');assert(await focus(after))
 await state([false,false],{},[])
 await set({outer:false});await flags(false)
 for(const label of labels)await label.tap()
 await state([true,true],{glass:'on',native:'on'},[['glass',true],['native',true]])
 await cdp.detach()
},{hasTouch:true,viewport:{width:900,height:650}})
console.log('PASS: live first legend, nested fieldset, keyboard, touch, stale-contact cancellation and FormData match native controls')
