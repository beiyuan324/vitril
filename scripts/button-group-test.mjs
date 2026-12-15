import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/button-group.mjs',async p=>{
 const set=change=>p.evaluate(change=>window.groupTest.set(change),change)
 const read=()=>p.evaluate(()=>window.groupTest.read())
 const reset=()=>p.evaluate(()=>window.groupTest.reset())
 const key=k=>p.keyboard.press(k)
 const item=id=>p.locator('[data-key="'+id+'"]')
 const focus=locator=>locator.and(p.locator(':focus')).waitFor()
 const before=p.locator('#before'),after=p.locator('#after'),undo=item('u')
 const revealed=async shown=>assert.equal(await undo.locator('span[aria-hidden]').getAttribute('aria-hidden'),String(!shown))

 await before.press('Tab');await focus(item('b'))
 await key('End');await focus(undo);await revealed(true)
 await key('Tab');await focus(after);await revealed(false)
 await before.press('Tab');await focus(undo)
 await undo.hover();await p.mouse.move(0,0);await revealed(true)
 await undo.hover();await before.focus();await revealed(true)
 await p.mouse.move(0,0);await revealed(false)

 // Neither disabling a focused link nor activating it through click() may
 // run its own click handler, the toolbar's handler or the default navigation.
 const link=item('l')
 await link.focus();await set({disabled:'il'});await focus(link)
 await key('Enter');await link.evaluate(el=>el.click())
 await key('ArrowLeft');await focus(item('i'))
 assert.equal(await item('i').getAttribute('aria-disabled'),'true')
 await key('Space');await key('Enter')
 await key('ArrowRight');await focus(link)
 await set({blocked:true});await before.press('Tab');await focus(link)
 await key('Home');await focus(item('b'));await key('Enter')
 assert.deepEqual(await read(),{events:[],hash:''})
 await set({blocked:false,disabled:''});await link.press('Enter')
 const enabled=await read()
 assert.deepEqual(enabled.events.sort(),['inner','outer'])
 assert.equal(enabled.hash,'#destination')
 await reset();await item('b').click();await item('i').tap()
 assert.deepEqual((await read()).events,['b','i'])
 // Check the first real keyboard action after touch, before changing the toolbar.
 await focus(item('i'));await key('Tab');await focus(after)

 await reset();await set({grouped:true,inner:true})
 // A locator.press() would move focus programmatically during the previous
 // gesture's synthetic mouseup. Enter from a real, external touch target.
 await before.tap();await focus(before)
 await key('Tab');await focus(item('b'));await key('Enter')
 await key('End');await focus(item('z'));await key('Space')
 assert.deepEqual((await read()).events,['z'])
 await set({grouped:false,inner:false,orientation:'vertical'})
 await item('b').press('ArrowDown');await focus(item('i'))
 await set({orientation:'horizontal',rtl:true});await item('b').press('ArrowLeft');await focus(item('i'))
 await set({rtl:false,loop:false});await item('b').press('ArrowLeft');await focus(item('b'))

 await reset();await undo.tap();await revealed(true)
 await set({show:false});await set({show:true});await revealed(false)
 await undo.tap();await revealed(true)
 await set({reveal:''});await set({reveal:'Redo'});await revealed(false)
 assert.deepEqual((await read()).events,['undo','undo'])

 // A disabled menu trigger stays in the arrow order but can't open the
 // menu. Vertical navigation owns ArrowDown again while it is disabled.
 await reset();await set({menuBlocked:true})
 await after.press('Tab');await focus(item('r'))
 await key('ArrowRight');await focus(item('m'))
 await key('Enter');await key('Space');await key('ArrowDown');await focus(item('m'))
 await set({orientation:'vertical'});await key('ArrowDown');await focus(item('s'))
 assert.deepEqual((await read()).events,[])
 await set({menuBlocked:false,orientation:'horizontal'})
 const menu=p.getByRole('menu')
 await item('m').press('Enter');await menu.waitFor()
 await p.getByRole('menuitem',{name:'Move'}).hover();await set({submenu:false})
 await p.waitForTimeout(260)
 assert.equal(await menu.count(),1)
 await key('Escape');await focus(item('m'))
 assert.deepEqual((await read()).events,['menu:true','menu:false'])

 const open=p.getByRole('button',{name:'Open',exact:true})
 await open.press('Enter');await item('a').press('ArrowRight')
 await focus(p.getByRole('button',{name:'Expand',exact:true}))
 await key('Escape');await focus(open)
},{hasTouch:true})
console.log('PASS: toolbar re-entry, disabled actions and links, keyboard/hover/touch labels, menu and popover focus')
