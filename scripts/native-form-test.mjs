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
 await b.locator('label').click()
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
 assert.deepEqual((await read()).events,[['first',''],['second',''],['linked','']])
 assert.equal((await read('a')).values[0],'other')
 await set({disabled:true});await set({disabled:false})
 assert.deepEqual(await data(),{first:'',second:'',plain:'',agree:'on',linked:''})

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
})
console.log('PASS: independent Vue forms, native reset, vetoes, reassociated field owners, and validation feedback')
