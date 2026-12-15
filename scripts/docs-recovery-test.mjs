// Run after npm run build. Exercise the prerendered pages and a real rejected
// route import, without changing app internals or contacting external URLs.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const prefix of ['','/tr']){
  const page=await browser.newPage({viewport:{width:320,height:670},colorScheme:prefix?'dark':'light',reducedMotion:'reduce'})
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const session=await page.context().newCDPSession(page)
  await session.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
  const main=page.locator('#app[data-vue-ready=true] main')
  const missing=prefix?'Sayfa bulunamadı':'Page not found'
  for(const path of ['/404','/unknown/path','/docs/unknown']){
   await page.goto(origin+prefix+path)
   const heading=main.getByRole('heading',{name:missing,exact:true})
   await heading.waitFor()
   assert.equal(await page.locator('html').getAttribute('lang'),prefix?'tr':'en')
   assert(await heading.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   const back=path.includes('/docs/')?main.locator('article a'):main.locator('a')
   assert.equal(await back.getAttribute('href'),path.includes('/docs/')?prefix+'/docs':prefix||'/')
   await back.press('Enter')
   await page.waitForURL(origin+(path.includes('/docs/')?prefix+'/docs':prefix||'/'))
   await main.getByRole('heading',{level:1}).first().waitFor()
   assert.equal(await heading.count(),0)
  }
  for(const leave of [false,true]){
   await page.goto(origin+prefix+'/docs/button',{waitUntil:'networkidle'})
   // Hold the chunk until the pending state is visible, then fail its request.
   let release
   const pending=new Promise(resolve=>{release=resolve})
   const chunk=/\/assets\/action-button-[^/]+\.js$/
   await page.route(chunk,async route=>{await pending;await route.abort()},{times:1})
   const request=page.waitForRequest(chunk)
   await main.locator('article header a[href$="/docs/action-button"]').press('Enter')
   await request
   const article=main.locator('article')
   await article.locator(':scope[aria-busy=true] > [role=status]').waitFor()
   if(leave){
    await page.goBack()
    await article.getByRole('heading',{name:'Button',exact:true}).first().waitFor()
   }
   release()
   if(leave){
    await page.waitForLoadState('networkidle')
    assert.equal(await article.getByRole('alert').count(),0)
    assert.equal(await article.getByRole('heading',{level:1}).innerText(),'Button')
   }else{
    await article.getByRole('alert').waitFor()
    assert.equal(await article.getAttribute('aria-busy'),null)
    const retry=article.getByRole('button',{name:prefix?'Sayfayı yenile':'Reload page'})
    await Promise.all([
     page.waitForResponse(r=>r.request().isNavigationRequest()&&r.url()===origin+prefix+'/docs/action-button'),
     retry.press('Enter'),
    ])
    await main.getByRole('heading',{name:'Action Button',level:1}).waitFor()
   }
  }
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: EN/TR 404, missing documentation, pending, failed and stale routes, and keyboard recovery at 320px with doubled default font size')
}finally{await browser?.close();await server.close()}
