// Production cold-entry diagnostic. Each navigation has a fresh, cache-disabled
// context. Time a real mouse click and observe its public effect, not just mount.
// Optional arguments: one or more standalone HTML paths to compare (in order).
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {basename,resolve} from 'node:path'
import {standaloneFile,demoFonts} from './standalone-demo.mjs'
import {gzipSync} from 'node:zlib'
import {preview} from 'vite'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'
import {offlineOutput} from './offline-output.mjs'

const inputs=process.argv.slice(2).map(path=>resolve(path))
const server=inputs.length?null:await preview({configFile:false,logLevel:'error',build:{outDir:resolve(process.env.COLD_DIST||'dist')},preview:{host:'127.0.0.1',port:0}})
const origin=server?'http://127.0.0.1:'+server.httpServer.address().port:''
const fileLabel=url=>basename(new URL(url).pathname)||'/'
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 const run=async (path,input)=>{
  const single=input?await standaloneFile(input):null
  const address=single?.url??origin+path
  const ctx=await browser.newContext({viewport:{width:1280,height:880},colorScheme:'light',reducedMotion:'no-preference'})
  try{
   if(input)await ctx.setOffline(true)
   else await ctx.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
   const page=await ctx.newPage()
   page.setDefaultTimeout(12000)
   const cdp=await ctx.newCDPSession(page)
   await cdp.send('Network.enable')
   await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
   const responses=[],failed=[],errors=[],external=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.on('request',r=>{
    if(input&&r.url()!==address&&!r.url().startsWith('data:'))external.push(new URL(r.url()).protocol+fileLabel(r.url()))
   })
   page.on('requestfailed',r=>failed.push({file:fileLabel(r.url()),error:r.failure()?.errorText}))
   page.on('response',r=>{if(r.url().startsWith(origin+'/')&&!input)responses.push(r)})
   await page.addInitScript(path=>{
    const home=path==='/',docs=path==='/docs/button'
    const t=window.entryClock={attempts:[]}
    const ready=path==='offline'?'#app[data-v-app]':'#app[data-vue-ready=true]'
    const selector=home?'header button[aria-label="Toggle theme"]':docs?'[role=tab][id$="-code"]':'main header button[aria-pressed]'
    document.addEventListener('click',e=>{
     if(!e.isTrusted)return
     const hit=!!e.target.closest(selector)
     const at=performance.now()
     t.attempts.push({at,hit})
     if(hit)t.click=at
    },true)
    const observe=new MutationObserver(()=>{
     if(!t.ready&&document.querySelector(ready))t.ready=performance.now()
     const button=document.querySelector(selector)
     if(!t.click||!button)return
     const changed=home?document.documentElement.dataset.theme==='dark':docs?button.getAttribute('aria-selected')==='true':button.getAttribute('aria-pressed')==='false'
     if(changed){t.confirmed=performance.now();observe.disconnect()}
    })
    observe.observe(document,{childList:true,subtree:true,attributes:true,attributeFilter:['data-v-app','data-vue-ready','aria-pressed','aria-selected','data-theme']})
    window.entryPoint=()=>{
     const button=t.ready&&document.querySelector(selector)
     if(button){
      const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2
      if(button.contains(document.elementFromPoint(x,y)))return {x,y}
     }
    }
   },path)
   await page.goto(address,{waitUntil:'commit'})
   // A pre-rendered example can appear before its async Vue component is
   // hydrated. Record misses and first *confirmed* action, not just a hit test.
   for(let i=0;i<45;i++){
    const point=await page.waitForFunction(()=>window.entryPoint?.())
    const {x,y}=await point.jsonValue()
    await page.mouse.click(x,y)
    const done=await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(!!window.entryClock.confirmed))))
    if(done)break
   }
   assert.ok(await page.evaluate(()=>!!window.entryClock.confirmed),'Control did not respond: '+path)
   await page.waitForLoadState('load')
   const report=await page.evaluate(async ()=>{
    await document.fonts.ready
    for(let i=0;i<10&&!performance.getEntriesByName('first-contentful-paint').length;i++)await new Promise(requestAnimationFrame)
    const {ready,click,confirmed,attempts}=window.entryClock
    return {
     ready,click,confirmed,attempts,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
     profile:document.documentElement.dataset.glassProfile,
     timing:[...performance.getEntriesByType('navigation'),...performance.getEntriesByType('resource')]
      .filter(e=>!e.name.startsWith('data:')).map(e=>({url:e.name,start:Math.round(e.startTime),end:Math.round(e.responseEnd),encoded:e.encodedBodySize})),
    }
   })
   assert.deepEqual(errors,[])
   assert.equal(report.profile,'performance')
   assert.ok(report.confirmed>=report.click&&report.click>=report.ready)
   if(input)assert.ok(!external.some(x=>/^https?:/.test(x)))
   const waterfall=[]
   if(!input)for(const res of responses){
    if(res.status()!==200)continue
    const data=await res.body(),type=res.request().resourceType()
    const time=report.timing.find(e=>e.url===res.url())
    waterfall.push({file:fileLabel(res.url()),type,ms:[time?.start,time?.end],bytes:data.length,gzip:type==='font'?data.length:gzipSync(data).length,encoding:res.headers()['content-encoding']||'identity',encoded:time?.encoded})
   }
   if(input){
    const data=await readFile(single.file)
    waterfall.push({file:'demo.html',type:'document',bytes:data.length,gzip:gzipSync(data).length})
   }
   const fonts=path==='/demo'||input?await demoFonts(page):[]
   const sum=(key,types)=>waterfall.reduce((total,r)=>types&&!types.includes(r.type)?total:total+r[key],0)
   console.log(JSON.stringify({path,ready:report.ready,click:report.click,confirmed:report.confirmed,fcp:report.fcp,attempts:report.attempts,bytes:sum('bytes'),gzip:sum('gzip'),scriptStyleGzip:sum('gzip',['script','stylesheet']),waterfall,fonts,failed,external}))
  }finally{await ctx.close();await single?.dispose()}
 }
 if(!inputs.length)for(const path of ['/','/demo','/docs/button'])await run(path)
 for(const input of inputs.length?inputs:[offlineOutput])await run('offline',input)
}finally{await browser?.close();await server?.close()}
