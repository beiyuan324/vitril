// Leave the built Demo with a captured pointer, before any pointerup.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,logLevel:'error',build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'})
 const errors=[]
 page.setDefaultTimeout(9000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 await page.addInitScript(()=>{
  const rails=new Map()
  window.ResizeObserver=class extends ResizeObserver{
   observe(el,options){
    if(el.getAttribute('role')==='slider')rails.set(el,this)
    return super.observe(el,options)
   }
   unobserve(el){rails.delete(el);return super.unobserve(el)}
   disconnect(){for(const [el,o] of rails)if(o===this)rails.delete(el);return super.disconnect()}
  }
  window.watching=el=>rails.has(el)
 })
 await page.goto(origin+'/demo')
 await page.locator('#app[data-vue-ready="true"]').waitFor()
 const range=page.getByRole('slider',{name:'亮度',exact:true})
 await range.press('ArrowRight')
 assert.equal(await range.getAttribute('aria-valuenow'),'47')
 assert.equal(await range.evaluate(el=>window.watching(el)),false)
 await range.evaluate(el=>{
  window.oldRail=el
  el.scrollIntoView({block:'center',behavior:'instant'})
 })
 await range.scrollIntoViewIfNeeded()
 const box=await range.boundingBox()
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
 await page.mouse.down()
 assert.equal(await range.evaluate(el=>window.watching(el)),true)
 await page.locator('footer a[href="/sponsors"]').evaluate(a=>a.click())
 await range.waitFor({state:'detached'})
 assert.ok(await page.evaluate(()=>!window.oldRail.isConnected&&!window.watching(window.oldRail)))
 await page.mouse.up()
 await page.locator('header a[href="/demo"]').evaluate(a=>a.click())
 await range.press('End')
 assert.equal(await range.getAttribute('aria-valuenow'),'100')
 assert.ok(await range.evaluate(el=>el!==window.oldRail&&!window.watching(el)))
 assert.deepEqual(errors,[])
 console.log('PASS: active slider sizing ends on SPA route exit; remounted keyboard navigation stays observer-free.')
}finally{await browser?.close();await server.close()}
