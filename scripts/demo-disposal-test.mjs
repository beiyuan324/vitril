import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server = await preview({configFile:false, logLevel:'error',
 preview: {host:'127.0.0.1', port:4389, strictPort:true} })
let browser
try {
 browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args:packaged.args})
 const page = await browser.newPage({viewport:{width:393,height:852}, reducedMotion:'reduce'})
 page.setDefaultTimeout(7500)
 const errors = []
 page.on('pageerror', e => errors.push(e.message))
 await page.clock.install()
 await page.goto('http://127.0.0.1:4389/demo')
 await page.locator('#app[data-vue-ready="true"]').waitFor()
 const send = page.getByRole('slider', {name:'滑动确认发送'})
 await send.focus()
 const publish = page.getByRole('button', {name:/^Publish/})
 const save = page.getByRole('button', {name:'Save',exact:true})
 // Use a virtual clock so a slow host cannot complete the simulated sends
 // while the test is still navigating. Record only the demo actions and
 // notification dismissal delays; do not keep their callbacks alive.
 await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()+1000)))
 await page.evaluate(() => {
  const schedule=window.setTimeout, cancel=window.clearTimeout
  const pending=new Map()
  const toasts=[]
  window.setTimeout=function(callback, ms, ...args) {
   if (![420,600,640,5000].includes(ms)) return schedule.call(this,callback,ms,...args)
   const id=schedule.call(this,function(...values) {
    pending.delete(id)
    return callback.apply(this,values)
   },ms,...args)
   if(ms===5000)toasts.push(location.pathname)
   pending.set(id,ms)
   return id
  }
  window.clearTimeout=function(id) {pending.delete(id);return cancel.call(this,id)}
  window.taskState=()=>({pending:[...pending.values()].sort((a,b)=>a-b),toasts})
 })
 const state=()=>page.evaluate(()=>window.taskState())
 const start=async()=>{
  await send.focus()
  await page.keyboard.press('End')
  await publish.evaluate(button=>button.click())
  await save.evaluate(button=>button.click())
  await page.clock.runFor(100)
  assert.deepEqual((await state()).pending,[420,600,640],'All three demo actions must be in flight')
 }
 await start()
 await page.locator('footer a[href="/sponsors"]').evaluate(link=>link.click())
 await page.waitForURL('**/sponsors')
 await page.locator('[data-showcase-scene]').waitFor({state:'detached'})
 const afterLeave=await state()
 await page.clock.runFor(1000)
 const afterDelay=await state()
 assert.deepEqual(afterLeave,{pending:[],toasts:[]},'Leaving the demo should cancel simulated requests')
 assert.deepEqual(afterDelay,afterLeave,'The disposed demo must not schedule notifications')
 await page.locator('header a[href="/demo"]').evaluate(link=>link.click())
 await send.waitFor({state:'attached'})
 await start()
 await page.clock.runFor(1000)
 assert.deepEqual((await state()).toasts,['/demo','/demo'],'A remounted demo must still finish both actions')
 assert.equal(await page.locator('[data-glass-toast]').count(),2)
 assert.equal(await page.getByRole('button',{name:'Saved',exact:true}).count(),1)
 assert.deepEqual(errors,[])
 console.log('PASS: page-owned actions stop on route exit and work again after remount.')
} finally {
 await browser?.close()
 await server.close()
}
