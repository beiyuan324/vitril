import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { capturePerformanceScene, summarizeCadence } from './frame-budget.mjs'
const port=4212, origin='http://127.0.0.1:'+port
const profile=process.env.GLASS_TRACE_PROFILE??'desktop'
const scenario=process.env.GLASS_TRACE_SCENARIO??'nested-scroll'
assert(['desktop','mobile-emulation'].includes(profile),'Unknown trace profile')
assert(['nested-scroll','tab-interaction','dynamic-background'].includes(scenario),'Unknown trace scenario')
const device=profile==='mobile-emulation'?{viewport:{width:393,height:852},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800}}
const tracePath=process.env.GLASS_TRACE_PATH??'.visual/scroll-cdp.json'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'inherit'})
let browser
try {
 let ready=false
 for(let i=0;i<50;i++){try{if((await fetch(origin)).ok){ready=true;break}}catch{}await wait(100)}
 assert(ready,'Local preview failed to start')
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({...device,reducedMotion:'no-preference'})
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
 const {epoch}=await page.evaluate(()=>{
  const mark=performance.mark('scroll-probe-start')
  return {epoch:performance.timeOrigin+mark.startTime}
 })
 const timerGaps=[]
 let previous=Date.now()
 const timer=setInterval(()=>{
  const now=Date.now()
  if(now-previous>=35)timerGaps.push({from:previous,to:now})
  previous=now
 },15)
 let sample
 try {
  sample=await page.evaluate(capturePerformanceScene,{scenario,sampleMs:8000,diagnostics:true})
 }finally{clearInterval(timer)}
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
 const names=new Map(events.filter(e=>e.name==='thread_name').map(e=>[`${e.pid}:${e.tid}`,e.args?.name]))
 const info=e=>({name:e.name,ms:Math.round(e.dur/100)/10,at:Math.round((e.ts-start.ts)/1000),main:e.tid===start.tid,thread:names.get(`${e.pid}:${e.tid}`)})
 const renderTask=/Layerize|Layout|Paint|Raster|Commit|BeginMainFrame|DrawFrame|Composite|FunctionCall|RunTask/
 const candidateTasks=events.filter(e=>e.ph==='X' && e.dur>=1000 && renderTask.test(e.name) && (e.pid===start.pid||/Compositor|Viz|Raster/.test(names.get(`${e.pid}:${e.tid}`)??'')))
 const stalls=sample.frameGaps.map(({from,to})=>{
  const lo=start.ts+(from-epoch)*1000
  const hi=start.ts+(to-epoch)*1000
  const overlapping=candidateTasks.filter(e=>e.ts+e.dur>lo&&e.ts<hi)
  const relevant=overlapping.filter(e=>!/^RunTask$/.test(e.name))
  return {atMs:Math.round(from-epoch),gapMs:Math.round((to-from)*10)/10,
   outsideBrowserOverlap:timerGaps.some(x=>x.to>from&&x.from<to),
   work:relevant.sort((a,b)=>b.dur-a.dur).slice(0,6).map(info)}
 })
 console.log(JSON.stringify({profile,scenario,stalls,cadence:summarizeCadence(sample.intervals),longFrames:sample.longFramesDuringSample,renderer:renderer.map(info),renderWork:renderWork.map(info)}))
}finally{await browser?.close();server.kill()}
