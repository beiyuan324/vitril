// Run after npm run build. DEMO_DIST may point at a reference build.
// Only count writes to the reels' own drum and lens cells. Tag the actual
// rAF functions that made those writes so no-op callbacks are visible too.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

async function inspectIntro(){
 const wheels=[...document.querySelectorAll('#forms [role=spinbutton]')]
 const cells=w=>[...w.querySelectorAll(':scope > span > span')]
 const center=el=>el.scrollIntoView({behavior:'instant',block:'center'})
 const stress=document.querySelector('.stress-scroller')
 const request=window.requestAnimationFrame
 const frames=async n=>{for(let i=0;i<n;i++)await new Promise(resolve=>request.call(window,resolve))}
 const centered=w=>cells(w).filter(el=>{
  const m=new DOMMatrixReadOnly(el.style.transform)
  return m.a===1&&m.d===1&&m.f===0&&el.textContent===w.getAttribute('aria-valuetext')
 }).length===2
 const snapshot=()=>wheels.map(w=>w.getAttribute('aria-valuetext'))
 const initial=snapshot()
 const shown=()=>wheels.filter(w=>w.firstElementChild.style.opacity==='1')
 const allAbove=()=>wheels.every(w=>w.getBoundingClientRect().bottom<0)
 const clocks=new Set()
 const empty=()=>({styles:0,texts:0,raf:0})
 let counts=empty()
 const record=records=>{for(const r of records)if(r.type==='attributes')counts.styles++;else counts.texts++}
 const observer=new MutationObserver(record)
 for(const cell of wheels.flatMap(cells))observer.observe(cell,{attributes:true,attributeFilter:['style'],childList:true})
 window.requestAnimationFrame=function(fn){
  return request.call(window,function(t){
   record(observer.takeRecords())
   try{return fn.call(this,t)}finally{
    const written=observer.takeRecords()
    if(written.length)clocks.add(fn)
    if(clocks.has(fn))counts.raf++
    record(written)
   }
  })
 }
 const measure=async n=>{counts=empty();await frames(n);record(observer.takeRecords());return {...counts}}
 try{
  center(wheels[0])
  await frames(4)
  const visible=await measure(26)
  const revealed=shown()
  // Below the 50% reveal threshold but still visible: do not cut off motion.
  window.scrollBy({top:wheels[0].getBoundingClientRect().top-innerHeight+62,behavior:'instant'})
  await frames(4)
  const box=wheels[0].getBoundingClientRect()
  const partlyVisible=box.top<innerHeight&&box.top+box.height/2>innerHeight
  const partial=await measure(8)
  center(stress)
  await frames(5)
  const before=allAbove(),hidden=await measure(42),after=allAbove()
  center(wheels[0])
  await frames(5)
  const settled=revealed.every(w=>shown().includes(w)&&centered(w))
  const returned=await measure(12)
  return {initial,final:snapshot(),revealed:revealed.length,cells:wheels.flatMap(cells).length,
   partlyVisible,allAbove:before&&after,settled,visible,partial,hidden,returned}
 } finally {
  window.requestAnimationFrame=request
  observer.disconnect()
 }
}

const server=await preview({configFile:false,logLevel:'error',build:{outDir:process.env.DEMO_DIST||'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
const failures=[]
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const [width,height] of [[1280,1280],[393,852]])for(const reducedMotion of ['no-preference','reduce']){
  const page=await browser.newPage({viewport:{width,height},reducedMotion,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(8000)
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  assert.equal(await page.locator('html').getAttribute('data-glass-profile'),'performance')
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  // Set up density in place. Scrolling to the real control would expose the
  // wheels on the way down and consume their one-shot entrance too early.
  await page.getByRole('button',{name:'密度：8',exact:true}).evaluate(el=>el.click())
  await page.locator('[data-scene-card="30"]').waitFor({state:'attached'})
  const row=await page.evaluate(inspectIntro)
  console.log(JSON.stringify({width,height,reducedMotion,...row}))
  assert.equal(row.cells,110)
  assert.equal(row.revealed,5)
  assert(row.allAbove&&row.partlyVisible)
  assert.deepEqual(row.final,row.initial)
  const quiet={styles:0,texts:0,raf:0}
  if(reducedMotion==='reduce'){
   assert.deepEqual(row.visible,quiet)
   assert.deepEqual(row.partial,quiet)
  }else for(const sample of [row.visible,row.partial])assert(sample.raf>0&&sample.styles>0)
  if(!row.settled||[row.hidden,row.returned].some(s=>s.styles||s.texts||s.raf))failures.push({width,reducedMotion})
  assert.equal(await page.locator('[data-scene-card]').count(),30)
  assert.deepEqual(errors,[])
  await page.close()
 }
 assert.deepEqual(failures,[],'Decorative entry must stop offscreen without replay or stale lens values')
 console.log('PASS: date reel entrance, partial visibility, offscreen work, return and reduced motion')
}finally{await browser?.close();await server.close()}
