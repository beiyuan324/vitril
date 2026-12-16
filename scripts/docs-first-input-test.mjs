// After npm run build. Keep only the live example JS pending; the route is
// mounted, but its pre-rendered examples can be visible well before hydration.
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { preview } from 'vite'
import { chromium } from 'playwright'
import bundled from '@sparticuz/chromium'

const outDir=resolve(process.env.DOCS_DIST||'dist')
const chunks=readdirSync(resolve(outDir,'assets')).filter(name=>/^Doc(?:Preview|ExampleContent)-.+\.js$/.test(name))
assert.equal(chunks.length,1,'Expected a separately loaded live example')
const server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
const chunk=origin+'/assets/'+chunks[0]
const errors=[],missed=[]
async function nativeHit(page,element,type='click'){
 await element.scrollIntoViewIfNeeded()
 const {x,y,width,height}=await element.boundingBox()
 if(type==='touch')await page.touchscreen.tap(x+width/2,y+height/2)
 else await page.mouse.click(x+width/2,y+height/2)
}
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 for(const locale of ['','/tr']){
  const url=origin+locale+'/docs/button'
  const labels=locale?['Önizleme','Kod']:['Preview','Code']
  const options={viewport:{width:locale?393:1280,height:850},hasTouch:!!locale,isMobile:!!locale,colorScheme:locale?'dark':'light',reducedMotion:'reduce'}
  const status=locale?'Etkileşim için JavaScript gerekir.':'JavaScript is required to use this preview.'
  const loading=locale?'Etkileşimli önizleme yükleniyor…':'Loading interactive preview…'
  const staticPage=await browser.newPage({...options,javaScriptEnabled:false})
  await staticPage.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
  await staticPage.goto(url)
  assert.equal(await staticPage.locator('article h1').innerText(),'Button')
  assert.deepEqual(await staticPage.locator('article [role=tablist]').first().getByRole('tab').allTextContents(),labels)
  const staticPreview=staticPage.locator('article [id$="-preview-panel"]').first()
  const staticSave=staticPreview.locator('button').filter({hasText:/^Save$/}).first()
  assert(await staticSave.isVisible(),'Keep the prerendered Save example visible without JavaScript')
  if(!await staticSave.evaluate(el=>!!el.closest('[inert]'))||!await staticPreview.getByText(status,{exact:true}).isVisible()){
   missed.push((locale||'/en')+' misleading static preview')
  }
  if(await staticPreview.getByRole('button',{name:'Save',exact:true}).count()){
   missed.push((locale||'/en')+' inert snapshot exposed as an interactive role')
  }
  assert(await staticPage.locator('article header a[href$="/docs/action-button"]').isVisible())
  const code=await staticPage.locator('article [id$="-code-panel"] pre').first().textContent()
  assert.match(code,/GlassButton/)
  await staticPage.close()
  for(const input of ['click','End','example-pointer','example-keyboard','tempo','navigate']){
   const page=await browser.newPage(options)
   page.setDefaultTimeout(6000)
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(/hydrat.*mismatch/i.test(m.text()))errors.push(m.text())})
   let release,held=false
   const gate=new Promise(resolve=>{release=resolve})
   await page.route('**/*',async route=>{
    const target=route.request().url()
    if(!target.startsWith(origin+'/'))return route.abort()
    if(target===chunk){held=true;await gate;held=false}
    await route.continue()
   })
   await page.addInitScript(()=>{
    window.events=[]
    window.writes=[]
    window.exampleHits=[]
    const hit=e=>{
     if(e.isTrusted&&e.target.closest('[role=tablist]'))window.events.push(e.key||e.type)
     if(e.isTrusted&&e.type==='click'){
      const action=e.target.closest('[id$="-preview-panel"] button,article [role="switch"]')
      if(action)window.exampleHits.push((action.getAttribute('aria-label')||action.textContent).trim())
     }
    }
    document.addEventListener('click',hit,true)
    document.addEventListener('keydown',hit,true)
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.writes.push(text)}}})
   })
   try{
    await Promise.all([page.waitForRequest(chunk),page.goto(input==='tempo'?origin+locale+'/docs/accordion':url,{waitUntil:'commit'})])
    const tabs=page.locator('#app[data-vue-ready=true] article [role=tablist]').first().getByRole('tab')
    const first=tabs.first(),last=tabs.last()
    await last.waitFor()
    assert.deepEqual(await tabs.allTextContents(),labels)
    const panel=page.locator('#'+await last.getAttribute('aria-controls'))
    const example=page.locator('#'+await first.getAttribute('aria-controls'))
    assert(held&&await example.isVisible()&&!await panel.isVisible())
    if(input==='tempo'){
     const tempo=page.locator('article [role="switch"]').first()
     assert(await tempo.isVisible())
     const inert=await tempo.evaluate(el=>!!el.closest('[inert]'))
     await nativeHit(page,tempo,locale?'touch':'click')
     const early=await page.evaluate(()=>window.exampleHits.slice())
     if(!inert||early.length||await tempo.getAttribute('aria-checked')!=='false'||await page.getByRole('switch',{name:locale?'Hızlı':'Quick'}).count()){
      missed.push((locale||'/en')+' pending tempo hit: '+JSON.stringify({inert,early}))
     }
     release()
     await page.waitForLoadState('networkidle')
     await tempo.press('Space')
     assert.equal(await page.locator('html').getAttribute('data-glass-tempo'),'quick')
     assert.equal(await tempo.getAttribute('aria-checked'),'true')
     continue
    }
    if(input.startsWith('example-')){
     const name=(locale||'/en')+' '+input
     const save=example.locator('button').filter({hasText:/^Save$/}).first()
     assert(await save.isVisible(),'Do not replace the prerendered example with a blank loading panel')
     const size=await example.boundingBox(), original=await save.elementHandle()
     const inert=await save.evaluate(el=>!!el.closest('[inert]'))
     const notice=await example.getByText(loading,{exact:true}).isVisible()
     const devtools=await page.context().newCDPSession(page)
     const {root}=await devtools.send('DOM.getDocument')
     const {nodeId}=await devtools.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#'+await example.getAttribute('id')+' button'})
     const {nodes:[ax]}=await devtools.send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false})
     await devtools.detach()
     if(input==='example-pointer'){
      await nativeHit(page,save,locale?'touch':'click')
     }else{
      await first.press('Tab')
     }
     const early=await page.evaluate(()=>window.exampleHits.slice())
     const focusInside=await example.evaluate(el=>el.contains(document.activeElement))
     if(!inert||!notice||!ax?.ignored||early.length||focusInside||await example.getByRole('button',{name:'Save',exact:true}).count()){
      missed.push(name+' pending state '+JSON.stringify({inert,notice,ignored:ax?.ignored,early,focusInside}))
     }
     assert(held)
     const focused=await page.evaluateHandle(()=>document.activeElement)
     release()
     await page.waitForLoadState('networkidle')
     assert(!await save.evaluate(el=>!!el.closest('[inert]')))
     assert(await example.getByRole('button',{name:'Save',exact:true}).isVisible())
     assert(!await example.getByText(loading,{exact:true}).isVisible())
     assert(await original.evaluate(el=>el.isConnected),'Hydrate the original preview instead of replacing it')
     assert.equal((await example.boundingBox())?.height,size?.height)
     assert(await focused.evaluate(el=>el===document.activeElement),'Do not move focus when the example becomes ready')
     assert.equal(await page.evaluate(()=>window.exampleHits.length),early.length,'Do not replay an earlier input')
     if(input==='example-pointer')await nativeHit(page,save,locale?'touch':'click')
     else {
      await first.press('Tab')
      assert(await save.evaluate(el=>el===document.activeElement))
      await page.keyboard.press('Enter')
     }
     await example.getByRole('button',{name:'Saved',exact:true}).waitFor()
     assert.equal(await page.evaluate(()=>window.exampleHits.length),early.length+1,'One trusted activation after the example becomes ready')
     console.log(name,{inert,notice,axIgnored:ax?.ignored,early,focusInside})
     continue
    }
    if(input==='navigate'){
     // A pending example must not hydrate an obsolete page after navigation.
     await page.locator('article header a[href$="/docs/action-button"]').press('Enter')
     await page.getByRole('heading',{level:1,name:'Action Button'}).waitFor()
     assert(held)
     release()
     await page.waitForLoadState('networkidle')
     const current=page.locator('article [id$="-preview-panel"]').first()
     await current.getByRole('button',{name:'Publish'}).waitFor()
     assert.equal(await current.getByRole('button',{name:'Save'}).count(),0)
     // The optional tempo toggle shares the same async bundle.
     await page.goto(origin+locale+'/docs/accordion',{waitUntil:'networkidle'})
     const tempo=page.getByRole('switch',{name:locale?'Hızlı':'Quick'})
     for(const on of [true,false]){
      await tempo.press('Space')
      assert.equal(await tempo.getAttribute('aria-checked'),String(on))
      assert.equal(await page.locator('html').getAttribute('data-glass-tempo'),on?'quick':null)
     }
     continue
    }
    if(input==='click')await last.click()
    else await first.press(input)
    // Check one trusted input with no retries, page-level replay or release.
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert(held)
    assert.deepEqual(await page.evaluate(()=>window.events),[input])
    const responded=await panel.isVisible()&&!await example.isVisible()&&
      await last.evaluate(el=>el.getAttribute('aria-selected')==='true'&&el.matches(':focus'))
    if(responded){
     assert.equal(await panel.locator('pre').textContent(),code)
     await page.keyboard.press('Tab')
     assert(await panel.getByRole('button').evaluate(el=>el.matches(':focus')))
     await page.keyboard.press('Enter')
     assert.deepEqual(await page.evaluate(()=>window.writes),[code])
    }
    release()
    await page.waitForLoadState('networkidle')
    const retained=await panel.isVisible()&&await last.getAttribute('aria-selected')==='true'
    const name=(locale||'/en')+' '+input
    console.log(name,{responded,retained})
    if(!responded||!retained){missed.push(name);continue}
    await last.press('Home')
    await example.waitFor()
    await example.getByRole('button',{name:'Save',exact:true}).click()
    await example.getByText('Saved',{exact:true}).first().waitFor()
    await first.press('ArrowRight')
    assert(await panel.isVisible())
    assert.deepEqual(await page.evaluate(()=>window.writes),[code])
   }finally{
    release()
    await page.close()
   }
  }
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(missed,[],'First Docs interaction contract failed during example hydration')
 console.log('PASS: EN/TR static and pending examples, first trusted Save/Quick, independent Code/Copy/tab keys, focus and route replacement')
}finally{await browser?.close();await server.close()}
