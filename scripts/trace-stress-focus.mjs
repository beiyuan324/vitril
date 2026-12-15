// node scripts/trace-stress-focus.mjs <reference-dist> [320|393|1280]
// The browser can rasterize unrelated surfaces. Report raw events, not FPS,
// affected pixels or totals of potentially nested CPU spans.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {fingerprintBuild} from './android-build-fingerprint.mjs'

const width=Number(process.argv[3]||393)
assert(process.argv[2]&&[320,393,1280].includes(width),'Provide a reference dist and optionally a width')
const viewport={width,height:width===1280?800:852}
const deviceScaleFactor=width===1280?1:2
const out=resolve(process.env.STRESS_TRACE_DIR||'.visual/focus-'+width)
await mkdir(out,{recursive:true})
const builds={},rows=[]
let browser
try{
 for(const [id,dir] of [['A',process.argv[2]],['B','dist']]){
  const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(dir)},preview:{host:'127.0.0.1',port:0}})
  builds[id]={dir,server,origin:'http://127.0.0.1:'+server.httpServer.address().port,sha:await fingerprintBuild(dir)}
 }
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const report={viewport,deviceScaleFactor,browser:browser.version(),reference:builds.A.sha,candidate:builds.B.sha,rows}
 for(const id of ['A','B','B','A']){
  const {origin}=builds[id]
  const page=await browser.newPage({viewport,deviceScaleFactor,hasTouch:true,isMobile:width<600,reducedMotion:'no-preference'})
  page.setDefaultTimeout(6500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  assert.equal(await page.locator('html').getAttribute('data-glass-profile'),'performance')
  const density=page.locator('[data-showcase-scene] button[aria-pressed]')
  await density.click()
  await page.locator('[data-scene-card="30"]').waitFor({state:'attached'})
  const region=page.locator('.stress-scroller')
  await region.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await page.mouse.move(0,0)
  await density.evaluate(el=>el.focus({preventScroll:true}))
  await page.keyboard.press('Tab')
  const travel=await region.evaluate(el=>el.scrollHeight-el.clientHeight)
  assert(travel>200)
  const move=async(key,mark)=>{
   if(mark)await page.evaluate(label=>{performance.mark(label+'-start')},mark)
   await page.keyboard.press(key)
   await page.waitForTimeout(480)
   if(mark)await page.evaluate(label=>{performance.mark(label+'-end')},mark)
   const [focus,top]=await region.evaluate(el=>[el.matches(':focus-visible'),el.scrollTop])
   assert(focus&&Math.abs(top-(key==='End'?travel:0))<2,'Focused region must reach '+key)
  }
  // Initial tile creation and cold rasterization are outside the trace.
  await move('End')
  await move('Home')
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline',transferMode:'ReturnAsStream'})
  const phases=['End1','Home1','End2','Home2']
  for(const label of phases)await move(label.slice(0,-1),label)
  const completion=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve))
  await cdp.send('Tracing.end')
  const {stream}=await completion
  const chunks=[]
  for(;;){
   const {data,base64Encoded,eof}=await cdp.send('IO.read',{handle:stream})
   chunks.push(Buffer.from(data,base64Encoded?'base64':'utf8'))
   if(eof)break
  }
  await cdp.send('IO.close',{handle:stream})
  const raw=Buffer.concat(chunks)
  await writeFile(join(out,rows.length+'-'+id+'.json'),raw)
  const events=JSON.parse(raw).traceEvents
  const metrics=phases.map(phase=>{
   const [a,b]=['start','end'].map(s=>events.find(e=>e.name===phase+'-'+s))
   assert(a&&b&&a.ts<b.ts&&a.tid===b.tid&&a.pid===b.pid)
   const range=events.filter(e=>e.ts>=a.ts&&e.ts<b.ts)
   const main=range.filter(e=>e.pid===a.pid&&e.tid===a.tid)
   const paints=main.filter(e=>e.name==='Paint')
   return {phase,ms:Math.round((b.ts-a.ts)/100)/10,
    scroll:main.filter(e=>e.name==='EventDispatch'&&e.args.data?.type==='scroll').length,
    layout:main.filter(e=>e.name==='Layout').length,paint:paints.length,
    framePaint:paints.filter(e=>e.args.data?.nodeName?.includes('stress-frame')).length,
    raster:range.filter(e=>e.name==='RasterTask').length}
  })
  assert(metrics.every(m=>m.scroll>0),'Each key must scroll the real region')
  assert.deepEqual(errors,[])
  const row={id,travel,metrics}
  rows.push(row)
  console.log(JSON.stringify(row))
  await writeFile(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n')
  await page.close()
 }
 for(const {dir,sha} of Object.values(builds))assert.equal(await fingerprintBuild(dir),sha)
}finally{
 await browser?.close()
 for(const {server} of Object.values(builds))await server.close()
}
