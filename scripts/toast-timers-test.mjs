import assert from 'node:assert/strict'
import { checkComponentPage } from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/toast-timers.mjs', async page => {
 // Use the browser's native timers for Infinity. Test clocks may coerce it differently.
 const permanent = await page.evaluate(async () => {
  const start = window.setTimeout
  let invalid = 0
  window.setTimeout = (fn,ms,...rest) => {
   if (ms === Infinity) invalid++
   return start(fn,ms,...rest)
  }
  const other = makeNotes({duration:Infinity})
  try {
   notes.success('Persistent',{duration:Infinity})
   other.info('Persistent by default')
   await new Promise(done => start(done,70))
   return [invalid,notes.items.value.length,other.items.value.length]
  } finally {
   window.setTimeout = start
   notes.clear()
   other.clear()
  }
 })
 assert.deepEqual(permanent,[0,1,1],'Infinity must not be passed to a native timeout')
 assert.deepEqual(await page.evaluate(() => traceClear()),[0],'one notification for batch clear; none for an empty queue')

 const now = Date.now()
 await page.clock.install({time:new Date(now)})
 await page.clock.pauseAt(new Date(now+1000))
 await page.evaluate(() => {
  const add = document.addEventListener, remove = document.removeEventListener
  const listeners = new Set()
  document.addEventListener = function(type,fn,opts) {
   if (type === 'visibilitychange') listeners.add(fn)
   return add.call(this,type,fn,opts)
  }
  document.removeEventListener = function(type,fn,opts) {
   if (type === 'visibilitychange') listeners.delete(fn)
   return remove.call(this,type,fn,opts)
  }
  window.subscriptions = () => listeners.size
 })
 // Synthetic document visibility plus a controlled clock: no host cadence assumption.
 const hidden = value => page.evaluate(value => {
  if (value) Object.defineProperty(document,'hidden',{value:true,configurable:true})
  else delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'))
 },value)
 const expect = async titles => assert.deepEqual(await page.evaluate(() => notes.items.value.map(x => x.title)),titles)
 const noListeners = async () => assert.equal(await page.evaluate(() => subscriptions()),0)
 assert.deepEqual(await page.evaluate(() => traceDismiss()),[1,0,1,1,0],'synchronous subscribers can dismiss a fresh or updated entry')
 await noListeners()
 await page.evaluate(() => {
  notes.success('One',{duration:1000})
  notes.info('Two',{duration:1000})
 })
 await page.clock.runFor(300)
 await hidden(true)
 await page.evaluate(() => notes.warning('Three',{duration:1200}))
 await page.clock.runFor(3000)
 await expect(['Three','Two','One'])
 await hidden(false)
 await page.clock.runFor(699)
 await expect(['Three','Two','One'])
 await page.clock.runFor(2)
 await expect(['Three'])
 await page.clock.runFor(500)
 await expect([])
 await noListeners()

 await page.evaluate(() => notes.info('Paused',{duration:800}))
 await page.clock.runFor(400)
 await page.evaluate(() => notes.pause())
 await hidden(true)
 await page.clock.runFor(500)
 await hidden(false)
 await page.clock.runFor(1500) // Restoring a tab must not resume a manually paused queue.
 await expect(['Paused'])
 await page.evaluate(() => notes.resume())
 await page.clock.runFor(399)
 await expect(['Paused'])
 await page.clock.runFor(2)
 await expect([])
 await noListeners()

 await hidden(true)
 await page.evaluate(() => {
  const id = notes.loading('Upload')
  notes.update(id,{type:'success',title:'Saved',duration:600})
  const other = notes.success('Unrelated',{duration:400})
  notes.dismiss(other)
 })
 await page.clock.runFor(1000)
 await expect(['Saved'])
 await page.evaluate(() => notes.clear())
 await noListeners()
 await hidden(false)
 await page.clock.runFor(1000)
 await expect([])
})
console.log('PASS: toast expiry, native Infinity, batch clear, overlapping pauses and document visibility')
