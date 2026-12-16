import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

const hint='Public project title', message='A title is required', failures=[]
const compare=(label,actual,expected)=>{
 try{assert.deepEqual(actual,expected)}catch{failures.push({label,actual,expected})}
}
await checkComponentPage('scripts/fixtures/input-native-validation.mjs',async page=>{
 const key='glass'
 const read=(k=key)=>page.evaluate(key=>window[key].read(),k)
 const patch=(patch,k=key)=>page.evaluate(([key,patch])=>window[key].set(patch),[k,patch])
 const field=(k=key)=>page.getByRole('textbox',{name:k+' project title'})
 const submit=(k=key)=>page.getByRole('button',{name:'Submit '+k})
 const noError=(label,s)=>compare(label,[s.desc,s.aria],[[hint],null])
 const error=(label,s)=>compare(label,[s.desc,s.aria],[[hint,message],'true'])
 const pill=page.locator('#glass [data-glass-host] > span.absolute[aria-hidden="true"]')
 const settlePill=async(label,shown)=>{
   try{await pill.waitFor({state:shown?'visible':'hidden',timeout:900})}
   catch{failures.push({label,expected:shown,actual:await pill.isVisible()})}
 }
 const reset=async options=>{
  await patch({value:'',disable:false,fieldset:false,controlled:false,hideAfter:0,...options})
  await page.getByRole('button',{name:'Reset glass'}).click()
  await page.waitForFunction(()=>window.glass.read().desc.length===1)
  await page.evaluate(()=>window.glass.clear())
 }
 const tryInvalid=async()=>{
  await submit().click()
  const s=await read()
  assert.equal(s.valid,false)
  assert(s.events.some(e=>e.type==='invalid'&&e.trust),'Trusted submit must run native constraint validation')
  assert(!s.events.some(e=>e.type==='submit'))
  return s
 }
 const cdp=await page.context().newCDPSession(page)
 const axDescription=async()=>{
  const {root}=await cdp.send('DOM.getDocument')
  const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#glass-input'})
  const {nodes:[field]}=await cdp.send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false})
  return field.description?.value
 }
 const compose=async(k=key)=>{
  await field(k).focus()
  await cdp.send('Input.imeSetComposition',{text:'東',selectionStart:1,selectionEnd:1})
 }
 try{
  noError('a pristine required field has no error before submit',await read())
  // Compare against the native control: clicking Submit first blurs and
  // commits composition, then submits once with the final text.
  await compose('native')
  const nativeDraft=await read('native')
  assert.equal(nativeDraft.value,'東')
  assert(nativeDraft.events.some(e=>e.type==='input'&&e.trust&&e.c))
  await submit('native').click()
  const native=await read('native')
  assert.deepEqual(native.events.filter(e=>e.type==='submit').map(e=>[e.trust,e.data]),[[true,[['title','東']]]])

  error('trusted invalid field exposes its reason',await tryInvalid())
  await settlePill('initial visual feedback',true)
  await compose()
  const draft=await read()
  assert.deepEqual([draft.value,draft.model,draft.data],[nativeDraft.value,'',nativeDraft.data])
  assert(draft.events.some(e=>e.type==='input'&&e.trust&&e.c))
  // A Vue re-render unrelated to the draft must not clear pending feedback.
  await patch({hideAfter:1})
  error('provisional valid text does not yet dismiss feedback',await read())
  await submit().click()
  const corrected=await read()
  assert.deepEqual([corrected.value,corrected.model,corrected.data],['東','東',native.data])
  assert.deepEqual(corrected.events.filter(e=>e.type==='submit').map(e=>[e.trust,e.m,e.data]),[[true,'東',native.data]])
  assert.deepEqual(corrected.events.filter(e=>e.type==='model').map(e=>e.m),['東'])
  noError('trusted valid submit dismisses the stale error',corrected)
  compare('accessible name retains only its own hint after correction',await axDescription(),hint)
  await settlePill('corrected field dismisses the persistent visual feedback',false)

  await reset({hideAfter:260})
  await tryInvalid()
  await settlePill('temporary feedback appears',true)
  await settlePill('temporary feedback has visually expired',false)
  error('description and invalid state survive auto-hide',await read())
  compare('AX description retains a single reason after auto-hide',await axDescription(),hint+' '+message)
  compare('there is one live status, not a second visual announcement',await page.locator('#glass').getByRole('status').allTextContents(),[message])
  await compose()
  await cdp.send('Input.imeSetComposition',{text:'',selectionStart:0,selectionEnd:0})
  error('cancelling the draft preserves the invalid reason',await read())
  assert.equal((await read()).model,'')
  await cdp.send('Input.imeSetComposition',{text:'海',selectionStart:1,selectionEnd:1})
  await cdp.send('Input.insertText',{text:'海'})
  const directCommit=await read()
  assert.deepEqual([directCommit.value,directCommit.model],['海','海'])
  noError('IME commit can correct the field without another submit',directCommit)

  for(const attribute of ['disable','fieldset']){
   await reset()
   error(attribute+' starts with reported feedback',await tryInvalid())
   await compose()
   await patch({[attribute]:true})
   const off=await read()
   assert.deepEqual([off.disabled,off.will,off.data],[true,false,[]])
   noError(attribute+' excludes inapplicable native feedback',off)
   await settlePill(attribute+' hides inapplicable visual feedback',false)
   await patch({[attribute]:false})
   const initial=(await read()).value
   await field().focus()
   await field().press('x')
   await submit().click()
   const recovered=await read()
   assert.equal(recovered.value,initial+'x')
   assert.deepEqual([recovered.model,recovered.valid,recovered.disabled],[recovered.value,true,false])
   assert.deepEqual(recovered.events.filter(e=>e.type==='submit').map(e=>[e.trust,e.data]),[[true,[['title',recovered.value]]]])
   noError(attribute+' re-enable permits input and native submit',recovered)
  }
  await reset()
  await patch({controlled:true,value:'Accepted locally'})
  await field().fill('Explicit parent error remains')
  assert.equal((await read()).valid,true)
  error('explicit controlled invalid remains authoritative',await read())
  await patch({controlled:false})
  noError('parent clears explicit invalid',await read())

  await reset()
  await tryInvalid()
  await reset()
  noError('trusted native reset clears previous validation',await read())
 }finally{await cdp.detach()}
})
assert.deepEqual(failures,[],'Native constraint feedback must track applicability and committed text')
console.log('PASS: trusted invalid/valid submit, IME cancellation and commit, auto-hide feedback, disable/fieldset/re-enable, explicit invalid, and native reset')
