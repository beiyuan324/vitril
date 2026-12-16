// Run after npm run build. Abort only the shared live-example asset after the
// prerendered article is usable; a failed preview is not a failed route.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { preview } from 'vite'
import { chromium } from 'playwright'
import bundled from '@sparticuz/chromium'

const outDir=resolve(process.env.DOCS_DIST||'dist')
const assets=readdirSync(resolve(outDir,'assets')).filter(name=>/^DocExampleContent-.+\.js$/.test(name))
assert.equal(assets.length,1)
const server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
const asset=origin+'/assets/'+assets[0]
const tabs=page=>page.locator('#app[data-vue-ready=true] article [role=tablist]').first().getByRole('tab')
const panel=page=>page.locator('article [id$="-preview-panel"]').first()
const statuses=page=>page.locator('article header').getByRole('status')
let browser

async function act(page,target,touch){
 if(!touch){await target.click();return}
 await target.scrollIntoViewIfNeeded()
 const {x,y,width,height}=await target.boundingBox()
 await page.touchscreen.tap(x+width/2,y+height/2)
}

async function context(cfg){
 const page=await browser.newPage({
  viewport:{width:cfg.touch?393:1280,height:790},hasTouch:cfg.touch,isMobile:cfg.touch,
  colorScheme:cfg.touch?'dark':'light',reducedMotion:'reduce',
 })
 page.setDefaultTimeout(7000)
 const telemetry={requests:0,failed:0,pageErrors:[],hydrateErrors:[],diagnostics:0}
 page.on('request',r=>{if(r.url()===asset)telemetry.requests++})
 page.on('requestfailed',r=>{if(r.url()===asset)telemetry.failed++})
 page.on('pageerror',err=>telemetry.pageErrors.push(err.message))
 page.on('console',msg=>{
  if(/hydrat.*mismatch/i.test(msg.text()))telemetry.hydrateErrors.push(msg.text())
  if(msg.text().includes('Could not load interactive documentation examples.'))telemetry.diagnostics++
 })
 await page.addInitScript(()=>{
  window.copied=[]
  window.liveHits=0
  document.addEventListener('click',event=>{
   if(event.isTrusted&&event.target.closest('[id$="-preview-panel"] button')?.textContent?.trim()==='Save')window.liveHits++
  },true)
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied.push(text)}}})
 })
 let release
 const gate=new Promise(done=>{release=done})
 let failNext=true
 await page.route('**/*',async route=>{
  const url=route.request().url()
  if(!url.startsWith(origin+'/'))return route.abort()
  if(url===asset&&failNext){failNext=false;await gate;return route.abort('failed')}
  return route.continue()
 })
 return {page,telemetry,release,async fail(){
  const failed=page.waitForEvent('requestfailed',{predicate:r=>r.url()===asset})
  release()
  assert.equal((await failed).failure()?.errorText,'net::ERR_FAILED')
 }}
}

async function describedByInAX(page,element){
 const cdp=await page.context().newCDPSession(page)
 try{
  const {root}=await cdp.send('DOM.getDocument')
  const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#'+await element.getAttribute('id')})
  const {nodes}=await cdp.send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false})
  assert.equal(nodes[0]?.role?.value,'tabpanel')
  return nodes[0]?.description?.value
 }finally{await cdp.detach()}
}

async function pending(page,url,cfg){
 await Promise.all([page.waitForRequest(asset),page.goto(url,{waitUntil:'commit'})])
 await tabs(page).last().waitFor()
 await panel(page).getByText(cfg.pending,{exact:true}).waitFor()
}
function clean(telemetry){
 assert.deepEqual(telemetry.pageErrors,[],'No unhandled loader rejections')
 assert.deepEqual(telemetry.hydrateErrors,[],'No hydration mismatch')
 assert.equal(telemetry.diagnostics,1,'One scoped diagnostic, not one per preview')
 assert.equal(telemetry.failed,1)
}

try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 for(const cfg of [
  {id:'EN',prefix:'',touch:false,code:'Code',copy:'Copy',pending:'Loading interactive preview…',static:'JavaScript is required to use this preview.',failed:'Could not load the interactive preview.',reload:'Reload page',tempo:'Quick'},
  {id:'TR',prefix:'/tr',touch:true,code:'Kod',copy:'Kopyala',pending:'Etkileşimli önizleme yükleniyor…',static:'Etkileşim için JavaScript gerekir.',failed:'Etkileşimli önizleme yüklenemedi.',reload:'Sayfayı yenile',tempo:'Hızlı'},
 ]){
  const staticPage=await browser.newPage({javaScriptEnabled:false,viewport:{width:cfg.touch?393:1280,height:790}})
  try{
   await staticPage.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
   await staticPage.goto(origin+cfg.prefix+'/docs/button')
   const example=panel(staticPage)
   assert(await example.getByText(cfg.static,{exact:true}).isVisible())
   assert.equal(await describedByInAX(staticPage,example),cfg.static)
   assert.equal(await example.getByText(cfg.pending,{exact:true}).count(),0,'Prerendered markup must not rely on an async stylesheet to hide loading text')
   assert.equal(await example.getByText(cfg.failed,{exact:true}).count(),0)
   assert.equal(await example.getByRole('button',{name:'Save',exact:true}).count(),0)
   assert((await example.boundingBox()).height>=340)
   console.log(cfg.id,'no-JavaScript visible and AX state agree; prerendered snapshot remains inert')
  }finally{await staticPage.close()}

  const input=await context(cfg)
  try{
   const {page,telemetry}=input
   const url=origin+cfg.prefix+'/docs/button'
   await pending(page,url,cfg)
   const example=panel(page),previewTab=tabs(page).first(),codeTab=tabs(page).last()
   const snapshot=example.locator('button').filter({hasText:/^Save$/}).first()
   assert(await snapshot.evaluate(el=>!!el.closest('[inert]')))
   assert.equal(await example.getByRole('button',{name:'Save',exact:true}).count(),0)
   // Coordinates, not a locator.click() which waits for a non-inert target.
   await snapshot.scrollIntoViewIfNeeded()
   const pos=await snapshot.boundingBox(),height=(await example.boundingBox()).height
   if(cfg.touch)await page.touchscreen.tap(pos.x+pos.width/2,pos.y+pos.height/2)
   else await page.mouse.click(pos.x+pos.width/2,pos.y+pos.height/2)
   assert.equal(await page.evaluate(()=>window.liveHits),0)
   await previewTab.focus()

   await input.fail()
   await example.getByText(cfg.failed,{exact:true}).waitFor()
   assert.equal(await describedByInAX(page,example),cfg.failed)
   assert.equal(await statuses(page).filter({hasText:cfg.failed}).count(),1,'One live description across all panels')
   assert.equal(await example.getByText(cfg.pending,{exact:true}).count(),0)
   assert.equal(await example.getByRole('button',{name:'Save',exact:true}).count(),0)
   assert.equal((await example.boundingBox()).height,height)
   assert(await previewTab.evaluate(el=>el.matches(':focus')))
   assert.equal(await page.evaluate(()=>window.liveHits),0)
   assert.equal(telemetry.requests,1,'Failure does not schedule more requests')

   assert.equal(await codeTab.innerText(),cfg.code)
   await act(page,codeTab,cfg.touch)
   const code=page.locator('#'+await codeTab.getAttribute('aria-controls'))
   const source=await code.locator('pre').textContent()
   assert.match(source,/GlassButton/)
   await act(page,code.getByRole('button',{name:cfg.copy,exact:true}),cfg.touch)
   assert.deepEqual(await page.evaluate(()=>window.copied),[source])

   await codeTab.press('Home')
   const reload=example.getByRole('button',{name:cfg.reload,exact:true})
   assert(await previewTab.evaluate(el=>el.matches(':focus')))
   await page.keyboard.press('Tab')
   assert(await reload.evaluate(el=>el.matches(':focus')))
   await Promise.all([
    page.waitForRequest(r=>r.isNavigationRequest()&&r.url()===url),
    page.keyboard.press('Enter'),
   ])
   const live=example.getByRole('button',{name:'Save',exact:true})
   await live.waitFor()
   assert.equal(await statuses(page).filter({hasText:cfg.failed}).count(),0)
   await act(page,live,cfg.touch)
   await example.getByRole('button',{name:'Saved',exact:true}).waitFor()
   assert.equal(await page.evaluate(()=>window.liveHits),1)
   assert.equal(telemetry.requests,2,'One explicit reload creates a fresh attempt')
   clean(telemetry)
   console.log(cfg.id,'settled localized AX failure, inert unfired snapshot, Code/Copy, stable focus, keyboard reload and fresh trusted Save')
  }finally{input.release();await input.page.close()}

  // Fail the optional tempo control too; deliberate navigation must still be
  // able to start a new load without making the failed article retry by itself.
  const navigation=await context(cfg)
  try{
   const {page,telemetry}=navigation
   await pending(page,origin+cfg.prefix+'/docs/accordion',cfg)
   const inertTempo=page.locator('article [role="switch"]').first()
   assert(await inertTempo.evaluate(el=>!!el.closest('[inert]')))
   await navigation.fail()
   await panel(page).getByText(cfg.failed,{exact:true}).waitFor()
   assert.equal(await inertTempo.count(),0)
   assert.equal(await page.getByRole('switch',{name:cfg.tempo}).count(),0)
   assert.equal(telemetry.requests,1)
   await page.locator('article header a[href$="/docs/toast"]').press('Enter')
   await page.getByRole('heading',{level:1,name:'Toast',exact:true}).waitFor()
   await page.waitForLoadState('networkidle')
   assert.equal(await panel(page).getByText(cfg.failed,{exact:true}).count(),0)
   assert.equal(await panel(page).getByText(cfg.pending,{exact:true}).count(),0)
   assert.equal(telemetry.requests,2)
   clean(telemetry)
   console.log(cfg.id,'failed Quick stays inert and removed; deliberate next article loads once without inherited error')
  }finally{navigation.release();await navigation.page.close()}

  const stale=await context(cfg)
  try{
   const {page,telemetry}=stale
   await pending(page,origin+cfg.prefix+'/docs/button',cfg)
   const home=page.getByRole('link',{name:'Vitril',exact:true}).first()
   await home.press('Enter')
   await page.waitForURL(url=>url.pathname.replace(/\/$/,'')===cfg.prefix)
   await page.locator('article [role=tablist]').first().waitFor({state:'detached'})
   await stale.fail()
   await page.waitForLoadState('networkidle')
   assert.equal(await page.getByText(cfg.failed,{exact:true}).count(),0)
   assert.equal(telemetry.requests,1)
   clean(telemetry)
   console.log(cfg.id,'rejecting the obsolete request after navigation did not disturb Home')
  }finally{stale.release();await stale.page.close()}
 }
 console.log('PASS: EN/TR static markup, preview failure, Code/Copy, focus, explicit reload, Quick, and stale navigation')
}finally{await browser?.close();await server.close()}
