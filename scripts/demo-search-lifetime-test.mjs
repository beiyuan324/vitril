// Deterministic lifecycle regression against the built demo. To compare two
// immutable builds, set DEMO_SEARCH_BASE to the old dist and run in ABBA order.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { fingerprintBuild } from './android-build-fingerprint.mjs'

const current=process.env.DEMO_SEARCH_DIST||'dist'
const base=process.env.DEMO_SEARCH_BASE
const errors=[]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})

// Count just the 250ms mock responses. Never retain their closures or nodes.
function instrument(){
 const schedule=window.setTimeout,cancel=window.clearTimeout
 const active=new Set()
 let started=0,fired=0,cancelled=0,peak=0
 window.setTimeout=function(fn,ms,...args){
  if(ms!==250)return schedule.call(this,fn,ms,...args)
  const id=schedule.call(this,function(...values){
   active.delete(id);fired++
   return fn.apply(this,values)
  },ms,...args)
  started++;active.add(id);peak=Math.max(peak,active.size)
  return id
 }
 window.clearTimeout=function(id){
  if(active.delete(id))cancelled++
  return cancel.call(this,id)
 }
 window.requests=()=>({started,fired,cancelled,peak,pending:active.size})
}
async function exercise(origin,realTime){
 const page=await browser.newPage({viewport:{width:393,height:852},reducedMotion:realTime?'no-preference':'reduce'})
 try{
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(7500)
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  if(!realTime)await page.clock.install()
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  await page.getByRole('button',{name:'密度：8'}).click()
  await page.locator('[data-scene-card="30"]').waitFor({state:'attached'})
  const input=page.getByRole('combobox',{name:'联想搜索'})
  const result=page.getByRole('option',{name:/Aurora/})
  await input.focus()
  const state=()=>page.evaluate(()=>window.requests())
  if(realTime){
   // Native animation-frame pacing and layout are controls, not pass criteria.
   await page.evaluate(instrument)
   const cdp=await page.context().newCDPSession(page)
   await cdp.send('Performance.enable')
   const metrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]))
   const before=await metrics()
   const pacing=await input.evaluate(async el=>{
    const times=[]
    for(let i=0;i<60;i++){
     times.push(await new Promise(resolve=>requestAnimationFrame(resolve)))
     el.value=i%2?'a':'ad'
     el.dispatchEvent(new Event('input',{bubbles:true}))
    }
    const gaps=times.slice(1).map((t,i)=>t-times[i])
    return {fps:+(59000/(times.at(-1)-times[0])).toFixed(2),worstMs:+Math.max(...gaps).toFixed(2)}
   })
   await result.waitFor({state:'attached'})
   const after=await metrics()
   return {...await state(),...pacing,layouts:after.LayoutCount-before.LayoutCount,styles:after.RecalcStyleCount-before.RecalcStyleCount}
  }
  await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)))
  await page.evaluate(instrument)
  for(let i=0;i<30;i++){
   if(i)await page.clock.runFor(16)
   await input.fill(i%2?'a':'ad')
  }
  const burst=await state()
  assert.equal(burst.started,30)
  await input.press('ArrowDown')
  await input.press('ArrowDown')
  const selected=()=>input.evaluate(el=>document.getElementById(el.getAttribute('aria-activedescendant'))?.innerText.split('\n')[0])
  await page.clock.runFor(249)
  assert.equal(await input.getAttribute('aria-busy'),'true')
  assert.equal(await result.count(),0)
  assert.equal(await selected(),'Grace Hopper')
  await page.clock.runFor(1)
  assert.equal(await input.getAttribute('aria-busy'),'false')
  assert.equal(await result.count(),1)
  assert.equal(await selected(),'Grace Hopper')
  const settled=await state()
  await input.fill('az')
  await input.press('Escape')
  const escaped=await state()
  assert.equal(await input.inputValue(),'')
  await input.fill('a')
  await page.locator('footer a[href="/sponsors"]').evaluate(el=>el.click())
  await page.waitForURL('**/sponsors')
  await input.waitFor({state:'detached'})
  const left=await state()
  await page.clock.runFor(300)
  assert.deepEqual(await state(),left,'No late mock responses after leaving the demo')
  await page.locator('header a[href="/demo"]').evaluate(el=>el.click())
  await input.fill('a')
  await page.clock.runFor(250)
  assert.equal(await result.count(),1,'A remounted demo can still search')
  return {burst,settled,escaped,left,remounted:await state()}
 }finally{await page.close()}
}
try{
 for(const outDir of base?[base,current,current,base]:[current]){
  const server=await preview({configFile:false,logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}})
  try{
   const origin='http://127.0.0.1:'+server.httpServer.address().port
   const hash=await fingerprintBuild(outDir)
   const controlled=await exercise(origin,false)
   const native=base?await exercise(origin,true):undefined
   console.log(JSON.stringify({outDir,hash,controlled,native}))
   if(outDir===current){
    assert.deepEqual(controlled.burst,{started:30,fired:0,cancelled:29,peak:1,pending:1})
    assert.equal(controlled.settled.fired,1)
    assert.equal(controlled.escaped.pending,0)
    assert.equal(controlled.left.pending,0)
    assert.equal(controlled.remounted.fired,2)
   }
  }finally{await server.close()}
 }
 assert.deepEqual(errors,[])
 console.log('PASS: the demo cancels superseded searches, preserves the latest answer and survives remount.')
}finally{await browser.close()}
