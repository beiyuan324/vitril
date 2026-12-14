import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { preview } from 'vite'
import { fingerprintBuild } from './android-build-fingerprint.mjs'
import { summarizeCadence, sampleMs, capturePerformanceScene } from './frame-budget.mjs'

// Diagnostic only. Use the shipped browser with a local production build; never write a gate report.
const pair=process.argv[2], expected=process.argv[3]
assert(['AB','BA','CC'].includes(pair),'Order must be AB, BA or CC.')
assert(/^[a-f0-9]{64}$/.test(expected??''),'Pass the expected production SHA-256 as the second argument.')
assert.equal(process.platform,'linux','Linux /proc/stat is required.')
assert(!process.env.CHROMIUM_PATH,'Use the bundled Chromium for this comparison.')
assert(packaged.args.includes('--in-process-gpu'),'The bundled browser flags changed.')
const executablePath=await packaged.executablePath()
function launch(mode){
 // A: official flags. B: no extra arguments. C: remove only the in-process GPU hint.
 if(mode==='B')return chromium.launch({executablePath})
 const args=mode==='A'?packaged.args:packaged.args.filter(s=>s!=='--in-process-gpu')
 return chromium.launch({executablePath,args})
}
async function describe(cdp) {
 const {gpu,commandLine}=await cdp.send('SystemInfo.getInfo')
 const cmd=commandLine?.split(/\s+/)??[]
 const {processInfo}=await cdp.send('SystemInfo.getProcessInfo')
 const counts={}
 for(const p of processInfo)counts[p.type]=(counts[p.type]||0)+1
 const flags=cmd.filter(s=>/^--(use-gl|use-angle|in-process-gpu|ignore-gpu-blocklist|single-process|no-zygote)(=|$)/.test(s))
 const {glRenderer,glVendor,glImplementationParts,inProcessGpu,sandboxed}=gpu.auxAttributes
 const {gpu_compositing,rasterization,webgl,webgl2,vulkan}=gpu.featureStatus
 return {counts,glRenderer,glVendor,glImplementationParts,inProcessGpu,sandboxed,gpu_compositing,rasterization,webgl,webgl2,vulkan,flags}
}
const profile='desktop'
const viewport={viewport:{width:1280,height:800},deviceScaleFactor:1,hasTouch:false,isMobile:false}
const fingerprint=await fingerprintBuild('dist')
assert.equal(fingerprint,expected)
const binary=createHash('sha256')
for await(const chunk of createReadStream(executablePath))binary.update(chunk)
const output='.visual/browser-'+profile+'-'+pair+'-'+Date.now()
await mkdir('.visual',{recursive:true})
await mkdir(output)
console.log(output)
const report={scope:'Diagnostic only, not gate evidence',profile,viewport,pair,startedAt:new Date(),fingerprint,binary:binary.digest('hex'),sampleMs,results:[],errors:[],complete:false}
const save=()=>writeFile(output+'/summary.json',JSON.stringify(report,null,2))
const errors=report.errors
const cpu=async c=>{
 const {processInfo}=await c.send('SystemInfo.getProcessInfo')
 const times=(await readFile('/proc/stat','utf8')).split('\n')[0].trim().split(/\s+/).slice(1,9).map(Number)
 assert.equal(times.length,8)
 return {times,processInfo}
}
function cpuDelta(start,end){
 const times=end.times.map((t,i)=>t-start.times[i]),[user,nice,system,,,irq,soft,steal]=times
 const total=times.reduce((a,b)=>a+b)
 assert(total>0 && times.every(t=>Number.isFinite(t)&&t>=0),'Invalid VM CPU sample')
 const processMs={}
 let matched=0
 for(const p of end.processInfo){
  const m=start.processInfo.find(old=>old.id===p.id&&p.type===old.type)
  if(!m)continue
  matched++
  processMs[p.type]=(processMs[p.type]??0)+Math.round((p.cpuTime-m.cpuTime)*1000)
 }
 return {stealPct:+(100*steal/total).toFixed(2),guestBusyPct:+(100*(user+nice+system+irq+soft)/total).toFixed(2),
   processMs,unmatchedStart:start.processInfo.length-matched,unmatchedEnd:end.processInfo.length-matched}
}
const port=4374,origin='http://127.0.0.1:'+port
const server=await preview({logLevel:'error',build:{outDir:'dist'},preview:{host:'127.0.0.1',port,strictPort:true}})
try {
 for(const [index,mode] of [...pair].entries()){
  const startedAt=new Date()
  const name=profile+'-'+mode+'-'+(index+1)
  const browser=await launch(mode)
  try{
   const page=await browser.newPage({...viewport,reducedMotion:'no-preference'})
   const c=await browser.newBrowserCDPSession()
   await page.goto('about:blank')
   const info=await describe(c)
   assert.equal(info.inProcessGpu,mode==='A')
   assert.equal(info.gpu_compositing,mode==='B'?'disabled_software':'enabled')
   assert.equal(info.rasterization,mode==='B'?'disabled_software':'enabled')
   assert.equal(info.counts.GPU??0,mode==='A'?0:1)
   const result={mode,name,version:browser.version(),startedAt,info,rows:[]}
   report.results.push(result);await save()
   const measure=async(scenario,trace,start)=>{
    const end=await cpu(c)
    const evidence={scenario,...summarizeCadence(trace.intervals),actions:trace.actions,scrollSpan:trace.scrollSpan,host:cpuDelta(start,end)}
    result.rows.push(evidence)
    await writeFile(output+'/'+name+'-'+scenario+'.json',JSON.stringify({trace,evidence,start,end},null,2))
    await save()
    console.log(JSON.stringify({mode,...evidence}))
   }
   const initial=await cpu(c)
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
   await measure('blank-control',{intervals:platformIntervals},initial)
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
   for(const scenario of ['dynamic-background','nested-scroll']){
    const start=await cpu(c)
    const trace=await page.evaluate(capturePerformanceScene,{scenario,sampleMs,diagnostics:false})
    await measure(scenario,trace,start)
    if(scenario==='nested-scroll')assert(trace.scrollSpan>25)
   }
   result.finishedAt=new Date()
   result.finalInfo=await describe(c)
   for(const k of ['glRenderer','inProcessGpu','gpu_compositing','rasterization'])assert.equal(result.finalInfo[k],info[k],k+' changed while sampling')
   await c.detach();await page.close()
  }finally{await browser.close()}
 }
 assert.deepEqual(errors,[])
 assert.equal(await fingerprintBuild('dist'),expected)
 report.complete=true
} catch(e){errors.push(e.stack);throw e}
finally{await save();await server.close()}
