// Test against the production demo, or --offline after npm run build:demo.
// Count direct origin reads and simulated work, not frame-time thresholds.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {offlineOutput} from './offline-output.mjs'

const offline=process.argv.includes('--offline')
const server=offline?null:await preview({configFile:false,build:{outDir:process.env.DEMO_DIST||'dist'},preview:{host:'127.0.0.1',port:0}})
const origin=offline?'':'http://127.0.0.1:'+server.httpServer.address().port
const failures=[]
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const reducedMotion of ['no-preference','reduce']){
  const page=await browser.newPage({viewport:reducedMotion==='reduce'?{width:393,height:852}:{width:1280,height:1280},reducedMotion})
  page.setDefaultTimeout(6500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  if(offline)await page.context().setOffline(true)
  else await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(offline?pathToFileURL(offlineOutput).href:origin+'/demo')
  if(!offline)await page.locator('#app[data-vue-ready=true]').waitFor()
  assert.equal(await page.locator('html').getAttribute('data-glass-profile'),'performance')
  await page.getByRole('button',{name:'密度：8',exact:true}).click()
  await page.locator('[data-scene-card="30"]').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const trigger=page.getByRole('button',{name:'触发全页波纹',exact:true})
  await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await trigger.focus()
  const point=await trigger.boundingBox()
  await trigger.evaluate(button=>{
   const data={clicks:0,rect:0,scans:0,started:0,fired:0}
   const get=button.getBoundingClientRect,query=document.querySelectorAll,schedule=window.setTimeout
   button.addEventListener('click',e=>{if(e.isTrusted)data.clicks++},true)
   button.getBoundingClientRect=function(){data.rect++;return get.call(this)}
   document.querySelectorAll=function(s){if(s==='[data-sweep-above]')data.scans++;return query.call(this,s)}
   window.setTimeout=function(fn,ms,...args){
    if(ms!==450)return schedule.call(this,fn,ms,...args)
    data.started++
    return schedule.call(this,function(...a){data.fired++;return fn.apply(this,a)},ms,...args)
   }
   window.sweepData=()=>({...data})
  })
  const filter=()=>page.locator('main>header [aria-hidden].pointer-events-none').first().evaluate(el=>getComputedStyle(el).filter)
  const original=await filter()
  for(let i=0;i<6;i++){
   if(i%2===0)await page.keyboard.press('Enter')
   else await page.mouse.click(point.x+point.width/2,point.y+point.height/2)
   assert.equal(await page.locator('main>header .aurora-alt').count(),(i+1)%2)
   assert.equal((await filter())!==original,i%2===0)
   assert(await trigger.evaluate(el=>!el.disabled&&!el.inert&&el===document.activeElement))
  }
  await page.waitForTimeout(600)
  const data=await page.evaluate(()=>window.sweepData())
  console.log(JSON.stringify({offline,reducedMotion,...data}))
  assert.equal(data.clicks,6)
  if(data.rect||data.scans||data.started||data.fired)failures.push(data)
  assert.equal(await filter(),original)
  assert.equal(await page.locator('[data-scene-card]').count(),30)
  assert.deepEqual(errors,[])
  await page.close()
 }
 assert.deepEqual(failures,[],'Default CSS should not compute a discarded optical origin or schedule fake work')
 console.log('PASS: repeated keyboard and mouse background swaps, reduced motion, focus and CSS work')
}finally{await browser?.close();await server?.close()}
