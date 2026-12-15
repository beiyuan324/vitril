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
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 for(const locale of ['','/tr']){
  const url=origin+locale+'/docs/button'
  const labels=locale?['Önizleme','Kod']:['Preview','Code']
  const options={viewport:{width:locale?393:1280,height:850},colorScheme:locale?'dark':'light',reducedMotion:'reduce'}
  const staticPage=await browser.newPage({...options,javaScriptEnabled:false})
  await staticPage.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
  await staticPage.goto(url)
  assert.equal(await staticPage.locator('article h1').innerText(),'Button')
  assert.deepEqual(await staticPage.locator('article [role=tablist]').first().getByRole('tab').allTextContents(),labels)
  assert(await staticPage.locator('article [id$="-preview-panel"]').first().getByRole('button',{name:'Save'}).isVisible())
  const code=await staticPage.locator('article [id$="-code-panel"] pre').first().textContent()
  assert.match(code,/GlassButton/)
  await staticPage.close()
  for(const input of ['click','End','navigate']){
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
    const hit=e=>{
     if(e.isTrusted&&e.target.closest('[role=tablist]'))window.events.push(e.key||e.type)
    }
    document.addEventListener('click',hit,true)
    document.addEventListener('keydown',hit,true)
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.writes.push(text)}}})
   })
   try{
    await Promise.all([page.waitForRequest(chunk),page.goto(url,{waitUntil:'commit'})])
    const tabs=page.locator('#app[data-vue-ready=true] article [role=tablist]').first().getByRole('tab')
    const first=tabs.first(),last=tabs.last()
    await last.waitFor()
    assert.deepEqual(await tabs.allTextContents(),labels)
    const panel=page.locator('#'+await last.getAttribute('aria-controls'))
    const example=page.locator('#'+await first.getAttribute('aria-controls'))
    assert(held&&await example.isVisible()&&!await panel.isVisible())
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
 assert.deepEqual(missed,[],'First Code action was lost before or during example hydration')
 console.log('PASS: EN/TR no-JS preview, first click and End, copy while example JS held, hydration, Save, keyboard return, route replacement and Quick')
}finally{await browser?.close();await server.close()}
