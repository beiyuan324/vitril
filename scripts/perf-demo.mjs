import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { spawn } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { fingerprintBuild } from './android-build-fingerprint.mjs'
import { summarizeCadence, sampleMs, capturePerformanceScene } from './frame-budget.mjs'

const origin='http://127.0.0.1:4189'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4189','--strictPort'],{stdio:'inherit'})
const profiles=[
 {name:'desktop',viewport:{width:1280,height:800},deviceScaleFactor:1,hasTouch:false,isMobile:false},
 {name:'mobile-emulation',viewport:{width:393,height:852},deviceScaleFactor:2,hasTouch:true,isMobile:true},
]
const cases=['dynamic-background','nested-scroll','tab-interaction']
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function cpuTimes(){
 try {
  const fields=(await readFile('/proc/stat','utf8')).split('\n',1)[0].trim().split(/\s+/).slice(1,9).map(Number)
  if(fields.length===8 && fields.every(Number.isFinite))return {total:fields.reduce((a,b)=>a+b,0),steal:fields[7]}
 } catch { /* unavailable on non-Linux hosts */ }
}
async function stealPercent(before){
 if(!before)return
 const after=await cpuTimes(), delta=(after?.total??0)-before.total
 if(delta>0)return Math.round((after.steal-before.steal)*10000/delta)/100
}
// A witness outside Chromium cannot identify the source of a stall, but a delay
// overlapping a page frame shows that the slowdown reached another process.
function watchHostTimer(){
 let previous=Date.now()
 const gaps=[]
 const timer=setInterval(()=>{
  const now=Date.now()
  if(now-previous>=35)gaps.push({from:previous,to:now})
  previous=now
 },15)
 return {
  stop:()=>clearInterval(timer),
  summarize(frames){
   return {hostTimerWorstMs:Math.max(0,...gaps.map(g=>g.to-g.from)),
    overlappingFrameGaps:(frames??[]).filter(frame=>gaps.some(g=>g.to>frame.from && g.from<frame.to)).length}
  },
 }
}
let browser
try{
 let ready=false
 for(let i=0;i<80;i++){try{if((await fetch(origin)).ok){ready=true;break}}catch{}await sleep(100)}
 assert(ready,'Production preview did not start.')
 const buildSha256=await fingerprintBuild('dist')
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[], data=[], controls=[]
 const diagnostics=process.env.GLASS_PERF_DIAGNOSTICS==='1'
 for(const {name,...profile} of profiles){
  const page=await browser.newPage({...profile,reducedMotion:'no-preference'})
  try{
   await page.goto('about:blank')
   const blankCpu=diagnostics?await cpuTimes():undefined
   const platformIntervals=await page.evaluate(ms=>new Promise((resolve,reject)=>{
    const out=[]
    let start,last,raf
    const timeout=setTimeout(()=>{cancelAnimationFrame(raf);reject(Error('Blank control sampling stalled.'))},ms+10000)
    function run(t){
     if(start===undefined)start=t
     if(last!==undefined)out.push(t-last)
     last=t
     if(t-start<ms)raf=requestAnimationFrame(run)
     else{clearTimeout(timeout);resolve(out)}
    }
    raf=requestAnimationFrame(run)
   }),sampleMs)
   controls.push({profile:name,scenario:'blank-control',...summarizeCadence(platformIntervals),cpuStealPct:await stealPercent(blankCpu)})
   await page.addInitScript(()=>{
    const base=HTMLCanvasElement.prototype.getContext
    window.__glassOpticalContexts=0
    HTMLCanvasElement.prototype.getContext=function(kind,...opts){
     if(/^(webgl|webgl2|experimental-webgl)$/.test(kind))window.__glassOpticalContexts++
     return base.call(this,kind,...opts)
    }
   })
   page.on('pageerror',error=>errors.push({profile:name,message:error.message}))
   const response=await page.goto(origin+'/demo',{waitUntil:'load'})
   assert(response?.ok())
   const scene=page.locator('[data-showcase-scene]')
   await scene.getByRole('button',{name:'密度：8',exact:true}).click()
   const box=scene.getByLabel('渲染压力滚动区')
   await box.scrollIntoViewIfNeeded()
   await page.mouse.move(0,0)
   await page.evaluate(()=>document.fonts.ready.then(()=>null))
   await page.waitForTimeout(1100)
   for(const scenario of cases){
    const startCpu=diagnostics?await cpuTimes():undefined
    const host=diagnostics?watchHostTimer():undefined
    let trace
    try{trace=await page.evaluate(capturePerformanceScene,{scenario,sampleMs,diagnostics})}
    finally{host?.stop()}
    if(scenario==='nested-scroll')assert(trace.scrollSpan>25,'The scroll workload did not move.')
    if(scenario==='tab-interaction')assert(trace.actions>=8,'The tab workload did not run.')
    data.push({profile:name,scenario,cards:30,tier:'lightweight',opticalContexts:0,actions:trace.actions,scrollSpan:trace.scrollSpan,
     ...summarizeCadence(trace.intervals),longFrames:trace.longFramesDuringSample,cpuStealPct:await stealPercent(startCpu),...host?.summarize(trace.frameGaps)})
   }
  }finally{await page.close()}
 }
 assert.equal(await fingerprintBuild('dist'),buildSha256,'Production files changed during the test.')
 const report={schemaVersion:2,buildSha256,browser:await browser.version(),device:'desktop/headless',
  scope:'Browser animation frame timing; mobile profile is a viewport and touch emulation, not physical hardware.',
  data,controls,errors}
 await writeFile(process.env.GLASS_PERF_REPORT??'perf-demo-report.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report,null,2))
}finally{await browser?.close();server.kill()}
