// Production documentation examples own their toasters. Shared application
// toasters, by contrast, may intentionally outlive a mounted notification region.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

async function verifyDocs(){
 const origin = 'http://127.0.0.1:4393'
 const server = await preview({configFile:false, logLevel:'error', preview:{host:'127.0.0.1',port:4393,strictPort:true}})
 let browser
 try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? await packaged.executablePath(),args:packaged.args})
  const page = await browser.newPage({viewport:{width:393,height:650},reducedMotion:'reduce'})
  page.setDefaultTimeout(8000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
  await page.goto(origin+'/docs/toast')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  await page.getByRole('button',{name:'Notify',exact:true}).waitFor({state:'attached'})
  const now=Date.now()
  await page.clock.install({time:new Date(now)})
  await page.clock.pauseAt(new Date(now+1000))
  // Let one upload finish on the page and expire normally first.
  await page.getByRole('button',{name:'Promise',exact:true}).evaluate(el=>el.click())
  await page.clock.runFor(450)
  await page.getByText('Photos uploaded',{exact:true}).waitFor({state:'attached'})
  await page.clock.runFor(5500)
  assert.equal(await page.locator('[data-glass-toast]:not([inert])').count(),0)
  // Count only simulated uploads and expiry timers, not transition callbacks.
  const started=await page.evaluate(async()=>{
   const pending=new Map(), start=window.setTimeout, clear=window.clearTimeout
   window.setTimeout=(fn,ms,...args)=>{
    if(ms!==400 && ms!==5000)return start(fn,ms,...args)
    const id=start(function(...a){pending.delete(id);return fn.apply(this,a)},ms,...args)
    pending.set(id,ms)
    return id
   }
   window.clearTimeout=id=>{pending.delete(id);return clear(id)}
   window.toastTimers=()=>[...pending.values()].sort((a,b)=>a-b)
   const buttons=['Notify','Success','New message','Promise'].map(text=>
    [...document.querySelectorAll('button')].find(el=>el.textContent.trim()===text))
   for(const btn of buttons)btn.click()
   await Promise.resolve()
   await Promise.resolve()
   const times=window.toastTimers()
   document.querySelector('header a[href="/demo"]').click()
   return times
  })
  assert.deepEqual(started,[400,5000,5000,5000])
  await page.waitForURL('**/demo')
  await page.locator('[data-showcase-scene]').waitFor({state:'attached'})
  assert.deepEqual(await page.evaluate(()=>window.toastTimers()),[],'local toast tasks must stop on route exit')
  await page.clock.runFor(800)
  assert.deepEqual(await page.evaluate(()=>window.toastTimers()),[],'a disposed example must not rearm an expiry')
  assert.equal(await page.locator('[data-glass-toast]').count(),0)
  assert.deepEqual(errors,[])
 } finally {await browser?.close();await server.close()}
}

await verifyDocs()
console.log('PASS: documentation notification disposal, pending uploads and normal expiry')
