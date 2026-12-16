// Production diagnostic, not a frame-rate gate. Run after npm run build:
// node scripts/trace-demo-combination.mjs [output directory] [dist directory]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {preview} from 'vite'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'
import {fingerprintBuild} from './android-build-fingerprint.mjs'

const out=resolve(process.argv[2]||'.visual/combination'),dist=resolve(process.argv[3]||'dist')
const sha=await fingerprintBuild(dist)
await mkdir(out,{recursive:true})
const server=await preview({configFile:false,logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
const viewport={width:1280,height:1280}
const round=n=>Math.round(n*10)/10

// Keep setup, navigation to the target and test-only geometry outside each
// measured window. Durations below are per event family, never added together.
function summarize(events,phase){
 const start=events.find(e=>e.name===phase.name+'-start')
 const end=events.find(e=>e.name===phase.name+'-end')
 assert.ok(start&&end&&start.pid===end.pid&&start.tid===end.tid&&end.ts>start.ts)
 const rows=events.filter(e=>e.pid===start.pid&&e.tid===start.tid&&e.ts>=start.ts&&e.ts<end.ts)
 const result={}
 for(const name of ['Layout','UpdateLayoutTree','Paint','EventDispatch','FunctionCall','FireAnimationFrame']){
  const spans=rows.filter(e=>e.ph==='X'&&e.name===name)
  result[name]={count:spans.length,ms:round(spans.reduce((sum,e)=>sum+e.dur,0)/1000)}
 }
 const installs=rows.filter(e=>e.name==='TimerInstall'&&e.args?.data?.timeout===450)
 const ids=new Set(installs.map(e=>e.args.data.timerId))
 const fires=rows.filter(e=>e.name==='TimerFire'&&ids.has(e.args?.data?.timerId))
 const intervals=phase.times.slice(1).map((t,i)=>t-phase.times[i])
 return {name:phase.name,ms:round((end.ts-start.ts)/1000),intervals:intervals.length,
  maxRafMs:intervals.length?round(Math.max(...intervals)):null,timers450:[installs.length,fires.length],...result}
}
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 const report={sha,browser:browser.version(),viewport,scope:'Matched-duration blank reference. Raw rAF within each phase, not FPS acceptance or a causal CPU comparison.'}
 for(const mode of ['demo','blank']){
  const blank=mode==='blank'
  const page=await browser.newPage({viewport,reducedMotion:'no-preference',colorScheme:'light'})
  const errors=[],phases=[]
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(blank?'about:blank':origin+'/demo')
  const target=name=>page.getByRole('button',{name,exact:true})
  if(!blank){
   await page.locator('#app[data-vue-ready=true]').waitFor()
   assert.equal(await page.locator('html').getAttribute('data-glass-profile'),'performance')
   await page.evaluate(()=>document.fonts.ready.then(()=>null))
   await target('密度：8').click()
   await page.locator('[data-scene-card="30"]').waitFor()
   await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
   await page.mouse.move(0,0)
  }
  await page.waitForTimeout(650)
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,toplevel',transferMode:'ReturnAsStream'})
  const completion=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve))
  const phase=async(name,action)=>{
   await page.evaluate(name=>{
    const p=window.phase={name,times:[],from:performance.mark(name+'-start').startTime}
    const step=t=>{p.times.push(t);p.raf=requestAnimationFrame(step)}
    p.raf=requestAnimationFrame(step)
   },name)
   await action()
   phases.push(await page.evaluate(()=>{
    const p=window.phase
    cancelAnimationFrame(p.raf)
    return {name:p.name,times:p.times,ms:performance.mark(p.name+'-end').startTime-p.from}
   }))
  }
  const prepare=async node=>{
   await node.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
   await node.focus()
   await page.waitForTimeout(250)
  }
  const key=name=>page.keyboard.press(name)
  if(blank){
   // No app or input. Keep the same browser, viewport, trace categories and
   // rAF sampler for each duration recorded on the loaded page.
   for(const p of report.demo.phases)await phase(p.name,()=>page.waitForTimeout(p.ms))
  }else{
   const motion=page.locator('main>header button[aria-pressed]').first()
   await prepare(motion)
   await phase('motion',async()=>{
    for(let i=0;i<4;i++){
     await key('Enter')
     assert.equal(await motion.getAttribute('aria-pressed'),String(i%2===1))
     await page.waitForTimeout(80)
    }
    await page.waitForTimeout(350)
   })
   const scroller=page.locator('.stress-scroller')
   await prepare(scroller)
   const span=await scroller.evaluate(el=>{
    const ribbon=document.querySelector('.aurora-ribbon')
    if(!ribbon.getAnimations().some(a=>a.playState==='running'))throw Error('No visible animated background')
    return el.scrollHeight-el.clientHeight
   })
   assert.ok(span>100)
   await phase('scroll',async()=>{
    for(const top of [span,0]){
     await scroller.evaluate((el,top)=>el.scrollTo({top,behavior:'smooth'}),top)
     await page.waitForTimeout(740)
     assert.ok(Math.abs(await scroller.evaluate(el=>el.scrollTop)-top)<2)
    }
   })
   const carousel=page.locator('[aria-roledescription=carousel]')
   const rail=carousel.locator('[tabindex="0"]').first()
   await prepare(rail)
   const b=await rail.boundingBox()
   await page.mouse.move(b.x+.8*b.width,b.y+b.height/2)
   await phase('drag',async()=>{
    await page.mouse.down()
    await page.mouse.move(b.x+.27*b.width,b.y+b.height/2,{steps:16})
    await page.mouse.up()
    await page.waitForTimeout(650)
   })
   assert.notEqual(await carousel.getByRole('radio',{name:'Spectrum'}).getAttribute('aria-checked'),'true')
   const sweep=target('触发全页波纹')
   await prepare(sweep)
   await phase('sweep',async()=>{
    for(let i=0;i<6;i++){
     await key('Enter')
     assert.equal(await page.locator('main>header .aurora-alt').count(),(i+1)%2)
     await page.waitForTimeout(80)
    }
    await page.waitForTimeout(600)
   })
   const pop=target('Popover')
   await prepare(pop)
   const panel=page.locator('[role=dialog][data-glass-popup]')
   await phase('popover',async()=>{
    for(let i=0;i<2;i++){
     await key('Enter')
     await panel.waitFor({state:'attached'})
     await page.waitForTimeout(200)
     await key('Escape')
     await panel.waitFor({state:'detached'})
     await pop.and(page.locator(':focus')).waitFor({state:'attached'})
    }
   })
   // A tall screen may reveal the date reel while preparing the popover.
   // Its one-time entrance can still be visible just after dismissal.
   await phase('post-close',()=>page.waitForTimeout(800))
   await page.waitForTimeout(3200)
   await phase('idle',()=>page.waitForTimeout(800))
   assert.equal(await page.locator('[data-scene-card]').count(),30)
   report.actions={motion:4,scrollPx:span*2,dragMoves:16,sweep:6,popovers:2}
  }
  await cdp.send('Tracing.end')
  const {stream}=await completion
  const buffers=[]
  for(;;){
   const {data,base64Encoded,eof}=await cdp.send('IO.read',{handle:stream})
   buffers.push(Buffer.from(data,base64Encoded?'base64':'utf8'))
   if(eof)break
  }
  await cdp.send('IO.close',{handle:stream})
  const raw=Buffer.concat(buffers)
  await writeFile(join(out,mode+'.json'),raw)
  const events=JSON.parse(raw).traceEvents
  report[mode]={phases,metrics:phases.map(p=>summarize(events,p))}
  console.log(mode,JSON.stringify(report[mode].metrics))
  assert.deepEqual(errors,[])
  await page.close()
 }
 assert.equal(await fingerprintBuild(dist),sha,'Production build changed during measurement')
 await writeFile(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n')
 console.log('Recorded the production combination and blank control for '+sha)
}finally{await browser?.close();await server.close()}
