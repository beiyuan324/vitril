// Run after the production build. Same real header and links; no simulated app internals.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {preview} from 'vite'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'

const dir=resolve(process.env.DRAWER_DIST??'dist')
const server=await preview({configFile:false,logLevel:'error',build:{outDir:dir},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
const routes={initial:'/sponsors',demo:'/demo'}
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 const growth=[]
 const scenarios=[
  {width:393,height:852,mode:'touch',size:16,prefix:'',menu:'Menu',close:'Close'},
  {width:320,height:210,mode:'keyboard',size:32,prefix:'/tr',menu:'Menü',close:'Kapat'},
 ]
 for(const {width,height,mode,size,prefix,menu,close} of scenarios){
  const touch=mode==='touch'
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1,colorScheme:prefix?'dark':'light',reducedMotion:'reduce'})
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
   const p=await ctx.newPage(),s=await ctx.newCDPSession(p)
   const errors=[],documents=[]
   p.setDefaultTimeout(8500)
   p.on('pageerror',e=>errors.push(e.message))
   p.on('console',e=>{if(/hydrat.*mismatch/i.test(e.text()))errors.push(e.text())})
   p.on('request',r=>{if(r.isNavigationRequest())documents.push(r.url())})
   await s.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:size}})
   await p.goto(origin+prefix+routes.initial)
   await p.waitForSelector('#app[data-vue-ready=true]')
   const trigger=p.locator('header button[aria-haspopup="dialog"]')
   assert.equal(await trigger.getAttribute('aria-label'),menu)
   const dialog=p.getByRole('dialog',{name:'Vitril',exact:true})
   const outside=p.locator('footer a[href$="/sponsors"]')
   const press=async locator=>touch?locator.tap():locator.press('Enter')
   const focusAt=loc=>loc.evaluate(el=>el===document.activeElement)
   const observeAX=async()=>{
    const ax=await s.send('Accessibility.getFullAXTree')
    return ax.nodes.filter(x=>x.role?.value==='dialog'&&x.name?.value==='Vitril'&&!x.ignored).length
   }
   const open=async()=>{
    await press(trigger)
    await dialog.waitFor()
    await p.waitForFunction(()=>document.activeElement?.closest('[role=dialog]')?.getAttribute('data-state')==='open')
    assert.equal(await observeAX(),1)
    assert.equal(await trigger.getAttribute('aria-expanded'),'true')
    assert.equal(await p.locator('#app').getAttribute('aria-hidden'),'true')
    const lock=await p.evaluate(()=>document.body.style.overflow==='hidden')
    assert.ok(lock,'Open dialog must lock page scrolling')
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
   }
   const closed=async({restoreFocus=true,readTab=false}={})=>{
    await dialog.waitFor({state:'hidden'})
    await p.waitForFunction(()=>document.body.style.overflow!=='hidden'&&getComputedStyle(document.body).pointerEvents!=='none'&&!document.querySelector('#app').hasAttribute('aria-hidden'))
    assert.equal(await observeAX(),0,'Closed drawer must leave the accessibility tree')
    assert.equal(await trigger.getAttribute('aria-expanded'),'false')
    if(restoreFocus)assert(await focusAt(trigger),'Close must restore opener focus')
    if(readTab){
     await p.keyboard.press('Tab')
     assert.equal(await p.evaluate(()=>!!document.activeElement?.closest('[role=dialog]')),false,'Tab reached an inactive dialog')
    }
   }
   assert.equal(await p.locator('[role=dialog]').count(),0,'No closed drawer should be installed before first use')
   const after=[]
   for(let i=0;i<6;i++){
    await open()
    if(mode==='keyboard'&&i===0){
     // Reach the last drawer link with backward wrapping, even in a short layout.
     const first=dialog.getByRole('button',{name:close,exact:true})
     await first.focus()
     await p.keyboard.press('Shift+Tab')
     const last=dialog.getByRole('link',{name:'GitHub',exact:true})
     assert(await focusAt(last))
     assert.equal(await last.evaluate(e=>{
      const r=e.getBoundingClientRect(),s=e.closest('[role=dialog]').getBoundingClientRect()
      return r.top>=s.top-1&&r.bottom<=s.bottom+1
     }),true)
     await p.keyboard.press('Escape')
    }else if(touch&&i===1){
     await p.touchscreen.tap(10,Math.round(height/3))
    }else{
     await press(dialog.getByRole('button',{name:close,exact:true}))
    }
    await closed({readTab:i===0})
    await s.send('HeapProfiler.collectGarbage')
    after.push(await s.send('Memory.getDOMCounters'))
   }
   const first=after[0],last=after.at(-1)
   console.log(JSON.stringify({dir,width,height,mode,size,first,last}))
   if(last.nodes-first.nodes>16||last.jsEventListeners-first.jsEventListeners>5)growth.push({mode,first,last})
   await open()
   await press(dialog.getByRole('link',{name:'Demo',exact:true}))
   await p.waitForURL(origin+routes.demo)
   const region=p.locator('[data-showcase-scene]')
   await region.waitFor()
   await closed({restoreFocus:false})
   await press(region.getByText('密度：8',{exact:true}))
   assert.equal(await region.locator('[data-scene-card]').count(),30)
   await press(outside)
   await p.waitForURL(origin+routes.initial)
   await region.waitFor({state:'detached'})
   // Normal interactions work again after changing the route.
   await open()
   await p.keyboard.press('Escape')
   await closed({readTab:true})
   assert.equal(documents.length,1,'The route cycle unexpectedly reloaded the page')
   assert.deepEqual(errors,[])
  }finally{await ctx.close()}
 }
 assert.deepEqual(growth,[],'Closed drawer DOM/listeners continue to grow')
 console.log('PASS: retained mobile header drawer is bounded, hidden and inert when closed, with correct focus and route navigation.')
}finally{await browser?.close();await server.close()}
