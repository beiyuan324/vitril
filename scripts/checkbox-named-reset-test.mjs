import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

const differences=[]
const compare=(name,actual,expected)=>{
 try{assert.deepEqual(actual,expected)}catch{differences.push({name,actual,expected})}
}
await checkComponentPage('scripts/fixtures/checkbox-named-reset.mjs',async page=>{
 const group=key=>page.locator('#form-'+key)
 const field=(key,name)=>group(key).getByRole('checkbox',{name,exact:true})
 const button=(key,type)=>group(key).getByRole('button',{name:type+' '+key})
 const read=key=>page.evaluate(key=>window.testForms.read(key),key)
 const set=(key,patch)=>page.evaluate(([key,patch])=>window.testForms.set(key,patch),[key,patch])
 const move=patch=>page.evaluate(patch=>window.testForms.move(patch),patch)
 const moved=()=>page.evaluate(()=>window.testForms.moving())
 const counts=()=>page.evaluate(()=>window.testForms.counts())
 const capture=(live,added,removed)=>({live,added,removed})
 const clear=()=>page.evaluate(()=>window.testForms.clear())
 const settle=()=>page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,20)))
 const reset=async(key,mode='key')=>{
  if(mode==='key')await button(key,'Reset').press('Enter')
  else{
   const b=await button(key,'Reset').boundingBox()
   await page.mouse.click(b.x+b.width/2,b.y+b.height/2)
  }
  await settle()
 }
 const touchLabel=async(key,name)=>{
  const b=await group(key).locator('label').filter({hasText:name}).boundingBox()
  await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
 }
 const cdp=await page.context().newCDPSession(page)
 const ax=async(key,name)=>{
  const {root}=await cdp.send('DOM.getDocument')
  const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#'+key+'-'+name+' button'})
  const {nodes:[control]}=await cdp.send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false})
  return {name:control.name.value,description:control.description?.value||null,
   checked:control.properties.find(p=>p.name==='checked').value.value,
   disabled:control.properties.some(p=>p.name==='disabled'&&p.value.value===true)}
 }
 const initial=[['account','on']],edits=[['updates','on']],both=[...initial,...edits]
 const visibleState=snapshot=>Object.fromEntries(Object.entries(snapshot.inputs).map(([name,{checked,mark}])=>[name,[checked,mark]]))
 try{
  compare('There is one lazy capture per reachable root',await counts(),{light:capture(1,1,0),shadow:capture(1,1,0)})
  // A Teleported Checkbox's props will not depend on what owns it.
  const movingField=page.getByRole('checkbox',{name:'Moving preference'})
  await movingField.press('Space')
  for(const key of ['native','a','b']){
   assert.deepEqual((await read(key)).data,initial)
   await field(key,'Keep session').press('Space')
   await touchLabel(key,'Email updates')
   assert.deepEqual((await read(key)).data,edits)
   for(const cancel of ['early','late']){
    await set(key,{cancel})
    await clear()
    await reset(key)
    const result=await read(key)
    assert.deepEqual(result.data,edits)
    assert.deepEqual(result.events,[['reset',true]],key+' '+cancel+' cancellation cannot emit input, change, or model')
   }
   await set(key,{cancel:''})
  }

  await clear()
  await reset('native','mouse')
  assert.deepEqual((await read('native')).data,initial)
  assert.deepEqual((await read('native')).events,[['reset',true]],'The native form reset does not emit input/change')
  await reset('a','mouse')
  const restored=await read('a')
  compare('A accepted reset restores initial true and false form values',restored.data,initial)
  compare('A visible buttons also reflect both defaults',visibleState(restored),{account:[true,true],updates:[false,false]})
  compare('A controlled model follows the approved native reset',restored.model,{account:true,updates:false})
  compare('A proposes only the changed Checkbox models',restored.events,
   [['reset',true],['model','account',true],['model','updates',false]])
  assert.deepEqual((await read('b')).data,edits,'A cannot reset B')
  assert.deepEqual((await read('b')).events,[])
  await button('a','Submit').press('Enter')
  compare('A actual next native submit reads restored data',(await read('a')).events.at(-1),['submit',true,initial])

  await set('b',{veto:true})
  await clear()
  await reset('b')
  const veto=await read('b')
  compare('B declines one proposed default without diverging',veto.data,both)
  compare('B visible/AX matches chosen veto model',visibleState(veto),{account:[true,true],updates:[true,true]})
  compare('B proposes both exactly once but emits no native edit events',veto.events,
   [['reset',true],['model','account',true],['model','updates',false]])
  compare('B checkbox default or veto still coherent in native AX',await ax('b','updates'),{name:'Email updates',description:null,checked:'true',disabled:false})

  await set('b',{veto:false,override:true,values:{account:true,updates:true}})
  await clear()
  await reset('b')
  const override=await read('b')
  compare('Explicit parent value from its reset handler wins',override.model,{account:false,updates:false})
  compare('Explicit parent override keeps visible and native state coherent',override.data,[])
  compare('Override schedules only other Checkbox proposals',override.events,[['reset',true],['model','updates',false]])

  await set('b',{override:false,disabled:true,values:{account:true,updates:true}})
  await clear()
  await touchLabel('b','Email updates')
  assert.deepEqual(await ax('b','updates'),{name:'Email updates',description:null,checked:'true',disabled:true})
  assert.deepEqual((await read('b')).data,initial)
  await touchLabel('b','Keep session')
  assert.equal((await read('b')).model.account,false,'First legend stays interactive in disabled fieldset')
  await set('b',{moveLegend:true})
  await touchLabel('b','Keep session')
  assert.deepEqual(await ax('b','account'),{name:'Keep session',description:'Account preference',checked:'false',disabled:true})
  assert.deepEqual((await read('b')).data,[])
  await reset('b')
  compare('Disabled controls also reset their visible/AX checked values',visibleState(await read('b')),{account:[true,true],updates:[false,false]})
  assert.deepEqual((await read('b')).data,[],'Reset does not submit disabled controls')
  await set('b',{disabled:false,moveLegend:false})
  compare('Re-enabled fields expose the actual reset value',(await read('b')).data,initial)

  await move({to:'a',checked:false})
  const sameNode=await movingField.elementHandle()
  await move({to:'b'})
  assert(await sameNode.evaluate(el=>el.closest('form')?.id==='form-b'),'Teleport keeps the same control in the new form')
  await clear()
  await reset('a')
  assert.deepEqual(await moved(),{checked:false,events:[]},'The old owner must stop resetting the moved control')
  await reset('b')
  compare('The new owner resets the existing instance',await moved(),{checked:true,events:[['model','moving',true]]})
  compare('The moved control is now submitted only by the new owner',(await read('b')).data,[...initial,['moving','on']])
  assert(!(await read('a')).data.some(([name])=>name==='moving'))

  await move({checked:false})
  await clear()
  await page.evaluate(()=>{
   document.getElementById('form-b').reset()
   window.testForms.move({show:false})
  })
  await settle()
  assert.deepEqual(await moved(),{checked:false,events:[]},'Unmount cancels its pending reset proposal')
  assert.equal(await movingField.count(),0)

  await set('a',{values:{account:false,updates:true}})
  await clear()
  await page.evaluate(()=>{
   const form=document.getElementById('form-a')
   form.reset()
   form.addEventListener('reset',e=>e.preventDefault(),{once:true})
   form.reset()
  })
  await settle()
  compare('A later veto does not swallow a prior accepted reset',(await read('a')).data,initial)
  compare('A batched accepted/vetoed sequence only proposes each real change once',(await read('a')).events,
   [['reset',true],['reset',true],['model','account',true],['model','updates',false]])

  await page.evaluate(()=>window.testForms.scope({groups:false}))
  compare('Removing the last named light control cleans its listener only',await counts(),{light:capture(0,1,1),shadow:capture(1,1,0)})
  await page.evaluate(()=>window.testForms.scope({looseName:'loose'}))
  compare('Adding a name later only registers once',(await counts()).light,capture(1,2,1))
  await page.evaluate(()=>window.testForms.scope({looseName:'changed'}))
  compare('Renaming a still-named control does not rebind',(await counts()).light,capture(1,2,1))
  await page.evaluate(()=>window.testForms.scope({looseName:undefined}))
  compare('Removing the name releases the listener',(await counts()).light,capture(0,2,2))

  const inShadow=()=>page.evaluate(()=>window.testForms.shadow())
  const shadowControl=page.getByRole('checkbox',{name:'Shadow preference'})
  assert.deepEqual(await inShadow(),{checked:true,data:[['shadow','on']]})
  await shadowControl.press('Space')
  assert.deepEqual(await inShadow(),{checked:false,data:[]})
  await page.getByRole('button',{name:'Reset shadow'}).click()
  await settle()
  const shadowEvents=await page.evaluate(()=>window.testForms.shadowEvents())
  assert.deepEqual(shadowEvents.map(({targetWasCleared,...event})=>event),[{trust:true,owner:true,canceled:false}])
  console.log('Open shadow reset target cleared after dispatch:',shadowEvents[0].targetWasCleared)
  compare('An open shadow root handles its own actual form reset',await inShadow(),{checked:true,data:[['shadow','on']]})
  await page.evaluate(()=>window.testForms.closeShadow())
  compare('Both roots have no surviving listener after removal',await counts(),{light:capture(0,2,2),shadow:capture(0,1,1)})
 }finally{await cdp.detach()}
},{hasTouch:true})
assert.deepEqual(differences,[],'Named Checkbox reset must preserve native form and controlled model semantics')
console.log('PASS: native/controlled checkbox resets, two forms, early/late cancellation, parent veto/override, real AX/FormData and dynamic owner cleanup')
