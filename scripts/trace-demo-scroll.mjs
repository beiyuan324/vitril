import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { preview } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { capturePerformanceScene, summarizeCadence } from './frame-budget.mjs'
import { fingerprintBuild } from './android-build-fingerprint.mjs'
import { traceEvidence } from './stall-evidence.mjs'

const port=Number(process.env.GLASS_TRACE_PORT??4212), origin='http://127.0.0.1:'+port
const profile=process.env.GLASS_TRACE_PROFILE??'desktop'
const scenario=process.env.GLASS_TRACE_SCENARIO??'nested-scroll'
assert(['desktop','mobile-emulation'].includes(profile),'Unknown trace profile')
assert(['nested-scroll','tab-interaction','dynamic-background','blank-control'].includes(scenario),'Unknown trace scenario')
const device=profile==='mobile-emulation'?{viewport:{width:393,height:852},deviceScaleFactor:2,hasTouch:true,isMobile:true}:{viewport:{width:1280,height:800}}
const tracePath=process.env.GLASS_TRACE_PATH??'.visual/scroll-cdp.json'
const buildSha256=await fingerprintBuild('dist')

// Keep the same duration, viewport, browser flags, trace categories and external
// timer on the blank page; only the application and its workload are absent.
function blankControl({sampleMs}) {
 return new Promise((resolve,reject)=>{
  const intervals=[],frameGaps=[]
  let start,last,raf
  const timeout=setTimeout(()=>{cancelAnimationFrame(raf);reject(Error('Blank frame sampling stalled.'))},sampleMs+10000)
  function step(t){
   start??=t
   if(last!==undefined){
    intervals.push(t-last)
    if(t-last>=35)frameGaps.push({from:performance.timeOrigin+last,to:performance.timeOrigin+t})
   }
   last=t
   if(t-start<sampleMs){raf=requestAnimationFrame(step);return}
   clearTimeout(timeout)
   resolve({intervals,frameGaps})
  }
  raf=requestAnimationFrame(step)
 })
}

const server=await preview({configFile:false,logLevel:'error',build:{outDir:'dist'},preview:{host:'127.0.0.1',port,strictPort:true}})
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({...device,reducedMotion:'no-preference'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 if(scenario==='blank-control')await page.goto('about:blank')
 else {
  await page.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext
   window.__glassOpticalContexts=0
   HTMLCanvasElement.prototype.getContext=function(kind,...args){
    if(/^(webgl|webgl2|experimental-webgl)$/.test(kind))window.__glassOpticalContexts++
    return original.call(this,kind,...args)
   }
  })
  const response=await page.goto(origin+'/demo')
  assert(response?.ok(),'The production demo failed to load.')
  const scene=page.locator('[data-showcase-scene]')
  await scene.getByText('密度：8',{exact:true}).click()
  await scene.getByLabel('渲染压力滚动区').scrollIntoViewIfNeeded()
  await page.mouse.move(0,0)
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
 }
 await page.waitForTimeout(1200)
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,toplevel,cc',transferMode:'ReturnAsStream'})
 const complete=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve))
 const epoch=await page.evaluate(()=>performance.timeOrigin+performance.mark('scroll-probe-start').startTime)
 const timerGaps=[], periodMs=15
 const now=()=>performance.timeOrigin+performance.now()
 let previous=now()
 function tick(){
  const t=now()
  if(t-previous>=35)timerGaps.push({from:previous,to:t})
  previous=t
 }
 const timer=setInterval(tick,periodMs)
 let sample
 try {
  const capture=scenario==='blank-control'?blankControl:capturePerformanceScene
  sample=await page.evaluate(capture,{scenario,sampleMs:8000,diagnostics:true})
 }finally{clearInterval(timer);tick()}
 const endEpoch=await page.evaluate(()=>performance.timeOrigin+performance.mark('scroll-probe-end').startTime)
 await cdp.send('Tracing.end')
 const {stream}=await complete
 let out=''
 while(true){const x=await cdp.send('IO.read',{handle:stream});out+=x.base64Encoded?Buffer.from(x.data,'base64').toString('utf8'):x.data;if(x.eof)break}
 await cdp.send('IO.close',{handle:stream})
 await mkdir(dirname(tracePath),{recursive:true})
 await writeFile(tracePath,out)
 assert.equal(await fingerprintBuild('dist'),buildSha256,'Production files changed during the trace.')
 assert.deepEqual(errors,[],'Page errors during tracing.')
 if(scenario==='nested-scroll')assert(sample.scrollSpan>25,'The scroll workload did not move.')
 if(scenario==='tab-interaction')assert(sample.actions>=8,'The tab workload did not run.')
 const {frameGaps,intervals,actions,scrollSpan,longFramesDuringSample}=sample
 const context={epoch,endEpoch,frameGaps,timerGaps,periodMs}
 const evidence=traceEvidence({...context,events:JSON.parse(out).traceEvents})
 const summary={scope:'Diagnostic only: no frame exclusions or attribution of cause.',profile,scenario,
  buildSha256,browser:browser.version(),actions,scrollSpan,cadence:summarizeCadence(intervals),longFrames:longFramesDuringSample,...evidence}
 await writeFile(tracePath+'.summary.json',JSON.stringify({...summary,context,intervals},null,2)+'\n')
 console.log(JSON.stringify(summary))
}finally{await browser?.close();await server.close()}
