import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {offlineOutput} from './offline-output.mjs'
import {checkComponentPage} from './component-test-page.mjs'

// Inspect the CSS animation timeline, not an FPS threshold or an inference
// about paint. The sticky chapter bar is opaque in both themes.
const server=await preview({configFile:false,logLevel:'error',build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
const failures=[]
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const offline of [false,true]){
  const page=await browser.newPage({viewport:{width:393,height:500},reducedMotion:'no-preference'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(8000)
  if(offline)await page.context().setOffline(true)
  else await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.addInitScript(()=>{
   const live={}
   const changes={barSizes:0,glowStarts:0}
   for(const [api,selector] of [['ResizeObserver','main>nav'],['IntersectionObserver','#stress .aurora-clip']]){
    const active=new Map()
    const Native=window[api]
    window[api]=class extends Native{
     constructor(callback,...options){
      super((entries,source)=>{
       if(api==='ResizeObserver'&&entries.some(e=>e.target.matches(selector)))changes.barSizes++
       callback.call(source,entries,source)
      },...options)
     }
     observe(node,options){
      if(node.matches(selector)){
       if(api==='IntersectionObserver')changes.glowStarts++
       active.set(this,node)
      }
      return super.observe(node,options)
     }
     unobserve(node){if(active.get(this)===node)active.delete(this);return super.unobserve(node)}
     disconnect(){active.delete(this);return super.disconnect()}
    }
    live[api]=active
   }
   window.glowObservers=()=>[live.ResizeObserver.size,live.IntersectionObserver.size]
   window.glowActivity=()=>({...changes})
  })
  const cdp=await page.context().newCDPSession(page)
  const report={offline}
  const frames=n=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(requestAnimationFrame)},n)
  const ready=async()=>{
   if(!offline)await page.locator('#app[data-vue-ready=true]').waitFor()
   await page.locator('[data-showcase-scene]').waitFor()
   await page.getByRole('button',{name:'密度：8',exact:true}).click()
   await page.locator('[data-scene-card="30"]').waitFor()
   await page.evaluate(()=>document.fonts.ready.then(()=>true))
   await frames(4)
  }
  const place=async target=>{
   for(let i=0;i<2;i++){
    await page.evaluate(target=>{
     const mask=document.querySelector('main>nav').getBoundingClientRect().height
     const bottom=document.querySelector('.aurora-clip').getBoundingClientRect().bottom
     scrollBy({top:bottom-(target==='away'?-10:target==='covered'?mask-6:target==='short'?25:target==='edge'?mask+2:mask+22),behavior:'instant'})
    },target)
    await frames(4)
   }
  }
  const sample=async(name,expected,covered=false)=>{
   await frames(3)
   const state=await page.evaluate(async()=>{
    const glow=document.querySelector('.aurora-ribbon'),bar=document.querySelector('main>nav')
    const r=glow.parentNode.getBoundingClientRect(),b=bar.getBoundingClientRect()
    const start=Math.max(r.top,0),end=Math.min(r.bottom,innerHeight)
    const sticky=getComputedStyle(bar).position==='sticky'
    const occluded=sticky&&end>start&&b.top<=start&&b.bottom>=end&&b.left<=r.left&&b.right>=r.right&&
     getComputedStyle(bar).opacity==='1'&&/^rgb\(/.test(getComputedStyle(bar).backgroundColor)&&
     [0.1,0.5,0.9].every(f=>bar.contains(document.elementFromPoint(r.left+r.width*f,start+(end-start)*f)))
    const animations=glow.getAnimations().filter(a=>a.playState==='running')
    let t=animations[0]?.currentTime,ticks=0
    for(let i=0;i<6;i++){
     await new Promise(requestAnimationFrame)
     const now=animations[0]?.currentTime
     if(now>t)ticks++
     t=now
    }
    return {mask:b.bottom,top:r.top,bottom:r.bottom,sticky,occluded,
     running:animations.length,ticks,willChange:getComputedStyle(glow).willChange}
   })
   if(covered)assert.ok(state.occluded,name+': did not position under an opaque bar '+JSON.stringify(state))
   if(expected)assert.ok(state.bottom>0&&!state.occluded,name+': expected visible '+JSON.stringify(state))
   if(state.running!==Number(expected)||state.willChange!==(expected?'transform':'auto')||(expected?state.ticks===0:state.ticks>0))failures.push({offline,name,state})
   report[name]=[+state.mask.toFixed(2),+state.bottom.toFixed(2),state.running,state.ticks]
  }
  const header=async text=>page.evaluate(text=>[...document.querySelectorAll('main>header button')].find(b=>b.textContent.includes(text)).click(),text)
  const hidden=async value=>page.evaluate(value=>{
   // The headless tab stays visible. Simulate only the document signal.
   if(value)Object.defineProperty(document,'hidden',{value:true,configurable:true})
   else delete document.hidden
   document.dispatchEvent(new Event('visibilitychange'))
  },value)
  await page.goto(offline?pathToFileURL(offlineOutput).href:origin+'/demo')
  await ready()
  await place('visible')
  await sample('visible',true)
  const initial=await page.evaluate(()=>window.glowActivity())
  await place('away')
  await sample('away',false)
  await place('covered')
  await sample('covered',false,true)
  report.scrollReads=await page.evaluate(async()=>{
   const el=document.querySelector('.stress-scroller'),native=Element.prototype.getBoundingClientRect
   let reads=0
   Element.prototype.getBoundingClientRect=function(){
    if(this.matches('main>nav,.aurora-clip,.aurora-ribbon,[data-scene-card]'))reads++
    return native.call(this)
   }
   try{
    const end=el.scrollHeight-el.clientHeight
    if(end<250)throw Error('Expected a real scroll range')
    for(let i=1;i<=12;i++){
     el.scrollTop=i*end/12
     await new Promise(requestAnimationFrame)
    }
    if(Math.abs(el.scrollTop-end)>2)throw Error('Nested scrolling stalled')
    return reads
   }finally{Element.prototype.getBoundingClientRect=native}
  })
  assert.equal(report.scrollReads,0,'Nested scrolling must not poll tile or chapter geometry')
  await sample('innerScroll',false,true)
  await header('切换')
  await sample('theme',false,true)
  await hidden(true)
  await sample('hidden',false,true)
  await hidden(false)
  await sample('resume',false,true)
  await page.emulateMedia({reducedMotion:'reduce'})
  await sample('reduced',false,true)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await sample('restored',false,true)
  await header('背景动画')
  await sample('manualOff',false,true)
  await header('背景动画')
  await sample('manualOn',false,true)
  await place('edge')
  await sample('sliver',true)
  await place('visible')
  await sample('exposed',true)
  report.stable=await page.evaluate(()=>window.glowActivity())
  assert.deepEqual(report.stable,initial,'Scrolling and animation state changes must not resize the bar or replace the observer')
  await page.reload()
  await ready()
  await place('covered')
  await sample('reload',false,true)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
  await page.setViewportSize({width:320,height:650})
  await place('covered')
  await sample('wrapped',false,true)
  await place('visible')
  await sample('wrappedExposed',true)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:16,fixed:13}})
  await page.setViewportSize({width:960,height:500})
  await place('covered')
  await sample('wide',false,true)
  await page.setViewportSize({width:960,height:150})
  await place('short')
  assert.equal(await page.locator('main>nav').evaluate(el=>getComputedStyle(el).position),'relative')
  await sample('noSticky',true)
  await page.setViewportSize({width:960,height:500})
  await place('covered')
  await sample('stickyAgain',false,true)
  assert.equal(await page.locator('[data-scene-card]').count(),30)
  report.resized=await page.evaluate(()=>window.glowActivity())
  report.observers=await page.evaluate(()=>window.glowObservers())
  assert.ok(report.observers[0]<=1&&report.observers[1]===1,'Only one active glow observer and at most one bar measurement')
  if(!offline){
   await page.locator('footer a[href="/sponsors"]').evaluate(link=>link.click())
   await page.locator('[data-showcase-scene]').waitFor({state:'detached'})
   await page.setViewportSize({width:960,height:150}) // No stale short-screen listener after unmount.
   await frames(3)
   report.afterRoute=await page.evaluate(()=>window.glowObservers())
   assert.deepEqual(report.afterRoute,[0,0])
  }
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(report))
  await page.close()
 }
 assert.equal(failures.length,0,JSON.stringify(failures.slice(0,3)))
 console.log('PASS: 30-card web/offline glow under the sticky bar, re-exposure, nested scroll, theme, document, motion and zoom.')
}finally{await browser?.close();await server.close()}

// Embedding the scene without a chapter bar must not reserve a phantom inset.
await checkComponentPage('scripts/fixtures/stress-alone.mjs',async page=>{
 assert.equal(await page.locator('main>nav').count(),0)
 const check=async bottom=>{
  await page.locator('.aurora-clip').evaluate((el,bottom)=>scrollBy({top:el.getBoundingClientRect().bottom-bottom,behavior:'instant'}),bottom)
  await page.waitForFunction(visible=>{
   const clip=document.querySelector('.aurora-clip')
   return (clip.getBoundingClientRect().bottom>0)===visible&&
    clip.querySelector('.aurora-ribbon').getAnimations().length===Number(visible)
  },bottom>0)
 }
 await check(15)
 await check(-8)
 await check(15)
},{reducedMotion:'no-preference',viewport:{width:393,height:400}})
console.log('PASS: the standalone scene uses the full viewport without a sticky bar.')
