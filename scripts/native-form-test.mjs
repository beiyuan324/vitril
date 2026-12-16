import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/native-form.mjs',async p=>{
 const a=p.locator('#a'),b=p.locator('#b')
 const field=name=>b.locator('input[name="'+name+'"]')
 const set=patch=>p.evaluate(patch=>window.forms.b.set(patch),patch)
 const read=(key='b')=>p.evaluate(key=>window.forms[key].read(),key)
 const clear=()=>p.evaluate(()=>{window.forms.a.clear();window.forms.b.clear()})
 const reset=b.getByRole('button',{name:'b reset'})
 const settle=()=>p.evaluate(()=>new Promise(r=>setTimeout(r,0)))
 const disabled=()=>b.locator('[data-glass-drop]').evaluateAll(nodes=>nodes.map(el=>el.disabled))
 const data=async()=>Object.fromEntries((await read()).data)
 assert.deepEqual(await p.evaluate(()=>{
   const ids=[...document.querySelectorAll('[id]')].map(n=>n.id)
   return ids.filter((id,i)=>ids.indexOf(id)!==i)
 }),[])
 // Updating names must target the real buttons, not their layout wrappers.
 const toggles=b.locator('[role="checkbox"],[role="switch"]')
 const ids=()=>toggles.evaluateAll(nodes=>nodes.map(node=>node.id))
 const original=await ids()
 const names=async(checkbox,toggle)=>{
  assert.equal(await b.getByRole('checkbox',{name:checkbox,exact:true}).count(),1)
  assert.equal(await b.getByRole('switch',{name:toggle,exact:true}).count(),1)
  assert.deepEqual(await ids(),original)
 }
 const descriptions=()=>toggles.evaluateAll(nodes=>nodes.map(node=>{
  const list=node.getAttribute('aria-describedby')
  return list?list.split(' ').map(id=>document.getElementById(id)?.textContent):[]
 }))
 await names('b agree','b notify')
 assert.deepEqual(await descriptions(),[['b details'],['b notifications']])
 const toggle=b.getByRole('switch')
 await toggle.focus()
 await set({naming:{label:''}})
 assert(await toggle.evaluate(node=>node===document.activeElement))
 assert.deepEqual(await descriptions(),[[],[]])
 await names('b details','b notifications')
 await set({naming:{label:'','aria-label':'named','aria-describedby':'b-hint'}})
 await names('named','named')
 assert.deepEqual(await descriptions(),[['b hint'],['b hint']])
 await set({naming:{label:'','aria-labelledby':'b-title'}})
 await names('b title','b title')
 await set({naming:{'aria-label':'named','aria-labelledby':'b-title','aria-describedby':'b-hint'}})
 await names('b title','b title')
 assert.deepEqual(await descriptions(),[['b hint','b details'],['b hint','b notifications']])
 assert.deepEqual(await toggles.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),['named','named'])
 assert.equal(await b.locator('[aria-label="named"]:not(button),[aria-labelledby="b-title"]:not(button),[aria-describedby="b-hint"]:not(button)').count(),0)
 await set({naming:{}})
 await names('b agree','b notify')
 assert(await toggle.evaluate(node=>node===document.activeElement))
 assert.deepEqual((await read()).events,[])

 // The other app starts without a label. In ordinary inline flow, adding
 // one must neither split the line nor replace the focused switch.
 const compact=a.getByRole('switch')
 await compact.focus()
 const shell=()=>compact.evaluate(el=>[document.activeElement===el,getComputedStyle(el.parentElement).display])
 assert.deepEqual(await shell(),[true,'inline-flex'])
 await p.evaluate(()=>window.forms.a.set({naming:{label:'Activity'}}))
 assert.deepEqual(await shell(),[true,'inline-flex'])
 assert(await compact.evaluate(el=>el.labels[0].control===el))
 await p.evaluate(()=>window.forms.a.set({naming:{}}))
 assert.deepEqual(await shell(),[true,'inline-flex'])

 // While the finger is down, add/remove the label, drag past the edge,
 // then release. A replacement button would lose the captured pointer.
 const cdp=await p.context().newCDPSession(p)
 const send=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:1}]:[]})
 const named=visible=>visible?{label:'Activity'}:{}
 for(const visible of [false,true])for(const action of ['on','off','cancel']){
  const on=action==='off'
  await p.evaluate(patch=>window.forms.a.set(patch),{notify:on,naming:named(visible)})
  await clear()
  const start=await compact.boundingBox()
  const captured=()=>compact.evaluate(el=>el.hasPointerCapture(window.forms.a.pointer))
  await compact.evaluate(el=>el.addEventListener('pointerdown',e=>{window.forms.a.pointer=e.pointerId},{once:true}))
  await send('touchStart',{x:start.x+start.width*(on ? .8 : .2),y:start.y+start.height/2})
  assert(await captured())
  await p.evaluate(naming=>window.forms.a.set({naming}),named(!visible))
  const next=await compact.boundingBox()
  const stillHeld=await captured()
  await send('touchMove',{x:start.x+start.width*(on ? .08 : .92),y:Math.max(start.y+start.height,next.y+next.height)+18})
  assert.deepEqual((await read('a')).events,[])
  await send(action==='cancel'?'touchCancel':'touchEnd')
  await settle()
  if(action==='cancel'){
   assert.deepEqual((await read('a')).events,[])
   await compact.tap()
  }
  assert.deepEqual((await read('a')).events,[['notify',!on]])
  assert.equal(await compact.getAttribute('aria-checked'),String(!on))
  assert(stillHeld)
 }
 await cdp.detach();await clear()

 await b.locator('label').filter({hasText:'b agree'}).click()
 assert.deepEqual((await read('a')).events,[])
 assert.deepEqual((await read()).events,[['checked',true]])
 await a.getByRole('textbox',{name:'a first'}).fill('other')
 for(const name of ['first','second','plain','linked'])await field(name).fill(name)
 await reset.focus();await clear()
 await set({prevent:true});await reset.click();await settle()
 assert.deepEqual(await data(),{first:'first',second:'second',plain:'plain',agree:'on',linked:'linked'})
 assert.deepEqual((await read()).events,[])

 await set({prevent:false});await reset.press('Enter');await settle()
 assert.deepEqual((await read()).values,['','',''])
 assert.deepEqual(await disabled(),[true,true,true,true])
 const accepted=(await read()).events
 // Checkbox and text controls reconcile independently after the reset.
 // Preserve the original order of all text proposals and require one checkbox proposal.
 assert.equal(accepted.length,4)
 assert.deepEqual(accepted.filter(([name])=>name!=='checked'),[['first',''],['second',''],['linked','']])
 assert.deepEqual(accepted.filter(([name])=>name==='checked'),[['checked',false]])
 assert.equal(await b.getByRole('checkbox',{name:'b agree',exact:true}).getAttribute('aria-checked'),'false')
 assert(!Object.hasOwn(await data(),'agree'),'An unchecked reset checkbox is not submitted')
 assert.equal((await read('a')).values[0],'other')
 await set({disabled:true});await set({disabled:false})
 assert.deepEqual(await data(),{first:'',second:'',plain:'',linked:''})

 // A reset handler can reject a controlled update. Explicit form owners
 // can change without remounting the field.
 await set({owner:'a'});await field('second').fill('kept');await set({reject:true})
 await field('linked').fill('outside');await reset.focus();await clear()
 await b.locator('form').evaluate(el=>el.reset());await settle()
 assert.equal(await field('second').inputValue(),'kept')
 assert.equal(await field('linked').inputValue(),'outside')
 assert.deepEqual((await read()).events,[['second','']])
 await a.locator('form').evaluate(el=>el.reset());await settle()
 assert.equal(await field('linked').inputValue(),'')
 assert.deepEqual((await read()).events,[['second',''],['linked','']])

 // Browser-initiated resets can flush Vue's handler before the default
 // action. Its explicit replacement text must outlive that native action.
 await set({reject:false,second:'',first:'edited',custom:'by parent'});await clear()
 await reset.click();await settle()
 assert.equal(await field('first').inputValue(),'by parent')
 assert.deepEqual((await read()).events,[])
 await set({custom:''})
 await b.locator('form').evaluate(el=>{
  el.reset()
  el.addEventListener('reset',event=>event.preventDefault(),{once:true})
  el.reset()
 })
 await settle()
 assert.deepEqual((await read()).events,[['first','']])

 // A pending reset cannot clear a replacement instance.
 await set({owner:'b',linked:'retained'});await clear()
 await b.locator('form').evaluate(el=>{el.reset();window.forms.b.set({show:false})})
 await settle();await set({show:true})
 assert.equal(await field('linked').inputValue(),'retained')
 assert.deepEqual((await read()).events,[])

 await field('plain').evaluate(el=>el.checkValidity())
 const reason=await field('plain').getAttribute('aria-describedby')
 assert(reason)
 assert.equal(await p.locator('#'+reason).textContent(),'b missing')
 await reset.click();await settle()
 assert.equal(await field('plain').getAttribute('aria-describedby'),null)
},{hasTouch:true})
console.log('PASS: independent Vue forms, live toggle labels and captured touch, native reset, vetoes, reassociated field owners, and validation feedback')
