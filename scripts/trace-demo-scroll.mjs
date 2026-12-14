import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { capturePerformanceScene, summarizeCadence } from './frame-budget.mjs'
const port=4212, origin='http://127.0.0.1:'+port
const tracePath=process.env.GLASS_TRACE_PATH??'.visual/scroll-cdp.json'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'})
let browser
try {
 let ready=false
 for(let i=0;i<50;i++){try{if((await fetch(origin)).ok){ready=true;break}}catch{}await wait(100)}
 assert(ready,'Local preview failed to start')
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'no-preference'})
 await page.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext
  window.__glassOpticalContexts=0
  HTMLCanvasElement.prototype.getContext=function(kind,...args){
   if(/^(webgl|webgl2|experimental-webgl)$/.test(kind))window.__glassOpticalContexts++
   return original.call(this,kind,...args)
  }
 })
 await page.goto(origin+'/demo')
 const scene=page.locator('[data-showcase-scene]')
 await scene.getByText('密度：8',{exact:true}).click()
 await scene.getByLabel('渲染压力滚动区').scrollIntoViewIfNeeded()
 await page.mouse.move(0,0)
 await page.evaluate(()=>document.fonts.ready.then(()=>null))
 await page.waitForTimeout(1200)
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,toplevel,cc',transferMode:'ReturnAsStream'})
 const complete=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve))
 await page.evaluate(()=>{performance.mark('scroll-probe-start')})
 const sample=await page.evaluate(capturePerformanceScene,{scenario:'nested-scroll',sampleMs:8000,diagnostics:true})
 await page.evaluate(()=>{performance.mark('scroll-probe-end')})
 await cdp.send('Tracing.end')
 const {stream}=await complete
 let out=''
 while(true){const x=await cdp.send('IO.read',{handle:stream});out+=x.base64Encoded?Buffer.from(x.data,'base64').toString('utf8'):x.data;if(x.eof)break}
 await cdp.send('IO.close',{handle:stream})
 await mkdir(dirname(tracePath),{recursive:true})
 await writeFile(tracePath,out)
 const events=JSON.parse(out).traceEvents
 const start=events.find(e=>e.name==='scroll-probe-start'),end=events.find(e=>e.name==='scroll-probe-end')
 assert(start && end,'Missing Chromium user-timing markers')
 const overlap=events.filter(e=>e.ts>=start.ts&&e.ts<=end.ts&&e.dur>=1500&&e.pid===start.pid)
 const renderer=overlap.filter(e=>e.tid===start.tid).sort((a,b)=>b.dur-a.dur).slice(0,35)
 const renderWork=overlap.filter(e=>/Paint|Raster|Layerize|Layout|Draw/i.test(e.name)).sort((a,b)=>b.dur-a.dur).slice(0,18)
 const info=e=>({name:e.name,ms:Math.round(e.dur/100)/10,at:Math.round((e.ts-start.ts)/1000),main:e.tid===start.tid})
 console.log(JSON.stringify({cadence:summarizeCadence(sample.intervals),longFrames:sample.longFramesDuringSample,renderer:renderer.map(info),renderWork:renderWork.map(info)}))
}finally{await browser?.close();server.kill()}
