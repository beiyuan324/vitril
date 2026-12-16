import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/menu-nested-keys.mjs',async page=>{
 const key=k=>page.keyboard.press(k)
 const set=patch=>page.evaluate(patch=>menuKeyboard.set(patch),patch)
 const read=()=>page.evaluate(()=>menuKeyboard.read())
 const button=page.getByRole('button',{name:'Workspace actions',exact:true})
 const sub=page.getByRole('menu',{name:'Move files',exact:true})
 const row=name=>page.getByRole('menuitem',{name,exact:true})
 const focus=el=>el.and(page.locator(':focus')).waitFor()
 const open=async()=>{
  await button.press('Enter');await focus(row('Alpha parent'))
  await key('ArrowDown');await focus(row('Move files'))
  await key('ArrowRight');await sub.and(page.locator(':focus-within')).waitFor()
 }
 const cdp=await page.context().newCDPSession(page)
 for(const stretch of [false,true]){
  await set({stretch,locked:false,claimed:false})
  const before=await read()
  await open()
  const blocked=row('Archive blocked')
  const root=await cdp.send('DOM.getDocument')
  const {nodeId}=await cdp.send('DOM.querySelector',{
   nodeId:root.root.nodeId,selector:'[role=menu][aria-labelledby] [aria-disabled=true]',
  })
  const {nodes:[node]}=await cdp.send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false})
  assert.equal(node.role.value,'menuitem')
  assert.equal(node.name.value,'Archive blocked')
  assert(node.properties.some(p=>p.name==='disabled'&&p.value.value===true))
  await key('End');await focus(row('Backup folder'))
  await key('a');await focus(row('Archive folder'))
  const rect=await blocked.boundingBox()
  await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2)
  assert.equal(await sub.count(),1)
  assert.deepEqual((await read()).actions,before.actions,'Disabled choice cannot act')
  await row('Archive folder').focus()
  await set({locked:true});await focus(sub)
  for(const k of ['Home','End','a','Enter'])await key(k)
  await focus(sub)
  await set({locked:false});await focus(row('Archive folder'))
  await key('ArrowLeft');await focus(row('Move files'))
  await key('Escape');await focus(button)

  // The surrounding editor already handles these keys in capture. The
  // portaled menu must not perform a second action or abandon its focus.
  await open();await key('End');await focus(row('Backup folder'))
  await set({claimed:true})
  for(const k of ['Control+Enter','Enter','Space']){
   await key(k)
   assert.deepEqual((await read()).actions,before.actions,'Do not select on a cancelled '+k)
   await focus(row('Backup folder'))
  }
  assert.deepEqual((await read()).capture.slice(before.capture.length),[['Enter',true,true],['Enter',true,false],[' ',true,false]])
  await set({claimed:false})
  await key('Enter');await focus(button)
  assert.deepEqual((await read()).actions,[...before.actions,'backup'])

  await button.press('Enter');await focus(row('Alpha parent'))
  await set({claimed:true});await key('Enter')
  await focus(row('Alpha parent'))
  assert.deepEqual((await read()).actions,[...before.actions,'backup'])
  await set({claimed:false});await key('Enter');await focus(button)
  assert.deepEqual((await read()).actions,[...before.actions,'backup','parent'])

  await set({claimed:true})
  await page.getByRole('button',{name:'After',exact:true}).press('Enter')
  assert.deepEqual((await read()).actions,[...before.actions,'backup','parent','outside'])
 }
 await cdp.detach()
},{hasTouch:true,viewport:{width:740,height:650}})
console.log('PASS: disabled nested menu AX, scoped typeahead and focus recovery, claimed keys, normal activation and unaffected outside button')
