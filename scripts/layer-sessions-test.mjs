import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/layer-sessions.mjs',async page=>{
 const cdp=await page.context().newCDPSession(page)
 const set=data=>page.evaluate(data=>window.layers.set(data),data)
 const read=()=>page.evaluate(()=>window.layers.read())
 const finish=()=>page.evaluate(()=>window.layers.finish())
 const accept=()=>page.evaluate(()=>window.layers.accept())
 const key=k=>page.keyboard.press(k)
 const button=name=>page.getByRole('button',{name,exact:true})
 const field=name=>page.getByLabel(name+' field',{exact:true})
 const focus=el=>el.and(page.locator(':focus')).waitFor()
 const panel=page.getByRole('dialog')
 const closed=async name=>{
  await panel.waitFor({state:'detached'})
  await focus(button(name))
 }
 const open=async name=>{
  await button(name).press('Enter')
  await focus(field(name))
 }

 for(const modal of [true,false]){
  await set({modal})
  await open('Dialog')
  await button('Save').press('Enter')
  await key('Escape')
  await closed('Dialog')
  await open('Dialog')
  await field('Dialog').fill('new edit')
  const before=(await read()).events.length
  await finish()
  const state=await read()
  assert.deepEqual(state.events.slice(before),[['saved',true]],'A stale Save must not dismiss a reopened dialog')
  assert.equal(state.dialog,true)
  await focus(field('Dialog'))
  assert.equal(await field('Dialog').inputValue(),'new edit')
  await button('Save').press('Enter')
  await finish()
  await closed('Dialog')
 }

 await set({modal:true})
 for(const name of ['Dialog','Popover']){
  const id=name.toLowerCase()
  await set({defer:true})
  await button(name).press('Enter')
  assert.equal(await panel.count(),0)
  await accept()
  await focus(field(name))
  await key('Escape')
  assert.equal((await read())[id],true)
  await accept()
  await closed(name)

  await set({defer:false})
  await open(name)
  const before=(await read()).events.length
  await cdp.send('Input.imeSetComposition',{text:'zu',selectionStart:2,selectionEnd:2})
  await key('Escape')
  assert.deepEqual((await read()).events.slice(before),[['composition',true]],'Escape belongs to the active IME')
  await cdp.send('Input.imeSetComposition',{text:'',selectionStart:0,selectionEnd:0})
  await focus(field(name))
  await set({prevent:true})
  await key('Escape')
  await key('Meta+.')
  assert.equal((await read())[id],true)
  await set({prevent:false})

  const search=page.getByLabel(name+' search',{exact:true})
  await search.fill('app')
  await key('Escape')
  assert.equal(await search.inputValue(),'')
  assert.equal((await read())[id],true)
  const menu=button(name+' menu')
  await menu.press('Enter')
  await page.getByRole('menu').waitFor()
  await key('Escape')
  await focus(menu)
  assert.equal((await read())[id],true)
  await key(name==='Dialog'?'Meta+.':'Escape')
  await closed(name)

  await open(name)
  await set({[id]:false,disabled:true})
  await button('After').focus()
  await panel.waitFor({state:'detached'})
  await focus(button('After'))
  assert.equal(await button(name).evaluate(el=>el.matches(':disabled')),true)
  await button(name).evaluate(el=>el.click())
  assert.equal((await read())[id],false)
  await set({disabled:false})
 }

 // A disabled trigger must not look clickable. Keep the system text color
 // at full opacity in forced palettes and use a border cue instead.
 const popover=button('Popover')
 const appearance=()=>popover.evaluate(el=>{
  const style=getComputedStyle(el)
  return [style.cursor,Number(style.opacity),style.borderTopStyle]
 })
 for(const forcedColors of ['none','active']){
  await page.emulateMedia({forcedColors})
  const before=await popover.boundingBox()
  assert.deepEqual(await appearance(),['pointer',1,'solid'])
  await set({disabled:true})
  const muted=forcedColors==='none'?['not-allowed',.4,'solid']:['not-allowed',1,'dashed']
  assert.deepEqual(await appearance(),muted,forcedColors+' disabled Popover')
  assert.deepEqual(await popover.boundingBox(),before)
  await set({disabled:false})
  assert.deepEqual(await appearance(),['pointer',1,'solid'])
 }
})
console.log('PASS: dialog sessions, delayed open/close, IME cancellation, nested Escape, focus handoff and disabled Popover cues')
