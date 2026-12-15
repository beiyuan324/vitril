import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/toast-focus.mjs',async page=>{
 const key=k=>page.keyboard.press(k)
 const focus=el=>el.and(page.locator(':focus')).waitFor()
 const dialog=page.getByRole('dialog'),open=page.getByRole('button',{name:'Open'})
 const name=page.locator('#name'),origin=page.locator('#export')
 const close=async()=>{await key('Escape');await dialog.waitFor({state:'detached'});await focus(open)}
 const events=()=>page.evaluate(()=>notifications.events)
 for(const mode of ['page','over-dialog','nested']){
  const modal=mode!=='page',nested=mode==='nested',queue=nested?'nested':'page'
  const shortcut=nested?'F7':'F6'
  const panel=page.locator('aside[aria-label="'+(nested?'Nested':'Page')+'"]')
  const tiles=panel.locator('[data-glass-toast]:not([inert])')
  const returning=nested?page.locator('#send'):modal?name:origin
  const start=async()=>{
   await origin.press('Enter')
   if(modal){await open.press('Enter');await focus(name)}
   if(nested)await returning.press('Enter')
   await key(shortcut);await focus(tiles.first())
   await key('Tab');await focus(tiles.locator('button').first())
  }
  const finish=async()=>{
   await focus(returning)
   if(modal)await close()
   await page.evaluate(()=>notifications.page.clear())
   await page.locator('[data-glass-toast]').first().waitFor({state:'detached'})
  }
  // A later result must not make the currently operated notification inert.
  await start()
  await page.evaluate(q=>notifications[q]('Upload complete'),queue)
  assert.equal(await tiles.count(),2,mode+': the focused tile must stay reachable')
  await focus(tiles.last().locator('button').first())
  await key('Escape');await focus(tiles.first())
  assert.match(await tiles.first().innerText(),/Upload complete/)
  await key('Escape');await finish()
  assert.deepEqual(await events(),[])

  // Removing an action is not the same as removing the notification.
  await start()
  const patch=what=>page.evaluate(({q,what})=>{
   const api=notifications[q]
   api.update(api.items.value[0].id,{[what]:undefined})
  },{q:queue,what})
  await patch('action');await focus(tiles.first())
  await key('Tab');await focus(tiles.getByText('Keep',{exact:true}))
  await patch('cancel');await focus(tiles.first())
  await key(shortcut);await focus(returning)
  await key(shortcut);await focus(tiles.first())
  await key('Escape');await finish()
  assert.deepEqual(await events(),[])
 }

 // Keep an explicitly collapsed stack closed as the counter changes.
 await origin.press('Enter');await origin.press('Enter');await key('F6')
 await key('Shift+Tab');await key('Shift+Tab');await key('Enter')
 const more=page.locator('[data-toast-more]')
 await focus(more)
 await page.evaluate(()=>notifications.page('New result'))
 await focus(more)
 assert.equal(await more.textContent(),'+2')
 await key('Enter')
 await focus(page.locator('[data-toast-less]'))
 await key('Tab');await key('Enter');await focus(origin)
 await page.locator('[data-glass-toast]').first().waitFor({state:'detached'})

 // A consumer moving focus after a removal must win over neighbor recovery.
 await origin.press('Enter');await origin.press('Enter');await key('F6')
 await page.evaluate(async()=>{
  const api=notifications.page
  api.dismiss(api.items.value[0].id)
  await Promise.resolve()
  document.getElementById('other').focus()
 })
 await focus(page.locator('#other'))
 await page.evaluate(()=>notifications.page.clear())
 await page.locator('[data-glass-toast]').first().waitFor({state:'detached'})

 // Likewise when an update removed only the action.
 await origin.press('Enter');await key('F6');await key('Tab')
 await page.evaluate(async()=>{
  const api=notifications.page
  api.update(api.items.value[0].id,{action:undefined})
  await Promise.resolve()
  document.getElementById('other').focus()
 })
 await focus(page.locator('#other'))
 await key('F6');await key('Tab');await key('Enter')
 await focus(page.locator('#other'))
 assert.deepEqual(await events(),['keep'])

 // An edit can become unavailable while its user visits a notification.
 // Return to the same dialog, not another action or the page behind it.
 const details=page.getByRole('button',{name:'Details',exact:true})
 for(const id of ['name','detail'])for(const mode of ['disabled','hidden','inert'])for(const leave of ['F6','Escape']){
  await origin.press('Enter');await open.press('Enter');await focus(name)
  const field=page.locator('#'+id)
  if(id==='detail'){await details.press('Enter');await focus(field)}
  const layer=page.locator('[role=dialog]').filter({has:field})
  await key('F6');await focus(page.locator('[data-glass-toast]:not([inert])'))
  await page.evaluate(mode=>notifications.unavailable.value=mode,mode)
  await key(leave)
  assert.ok(await layer.evaluate(el=>el===document.activeElement),[id,mode,leave].join(': '))
  await key('Tab')
  assert.ok(await layer.evaluate(el=>el.contains(document.activeElement)))
  if(id==='detail'){await key('Escape');await focus(details)}
  await close()
  await page.evaluate(()=>{notifications.unavailable.value='';notifications.page.clear()})
  await page.locator('[data-glass-toast]').first().waitFor({state:'detached'})
 }
 await page.locator('#other').focus()

 // While the original card holds focus both finite timers must stay paused,
 // then resume with their own remaining durations on exit.
 const now=Date.now()
 await page.clock.install({time:new Date(now)})
 await page.clock.pauseAt(new Date(now+1000))
 const titles=()=>page.evaluate(()=>notifications.page.items.value.map(x=>x.title))
 await page.evaluate(()=>notifications.page('Original',{duration:900}))
 await page.clock.runFor(250)
 await key('F6')
 await page.evaluate(()=>notifications.page('Result',{duration:400}))
 await page.clock.runFor(3200)
 assert.deepEqual(await titles(),['Result','Original'])
 await key('F6');await focus(page.locator('#other'))
 await page.clock.runFor(401);assert.deepEqual(await titles(),['Original'])
 await page.clock.runFor(250);assert.deepEqual(await titles(),[])
 await focus(page.locator('#other'))
})
console.log('PASS: notification focus under arrivals, action removal and independent page/dialog queues')
