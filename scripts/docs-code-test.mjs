// Run against a production build. All clipboard writes are simulated in-page.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const locale of ['','/tr'])for(const width of [320,768]){
  const page=await browser.newPage({viewport:{width,height:width===320?568:900},colorScheme:locale?'dark':'light',reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
  await page.addInitScript(()=>{
   const writes=window.testWrites={values:[],mode:'ok'}
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
    writes.values.push(text)
    if(writes.mode==='denied')throw new DOMException('Permission denied','NotAllowedError')
    if(writes.mode==='pending')await new Promise(resolve=>{writes.finish=resolve})
   }}})
  })
  const path=locale+'/docs/button'
  const [copyLabel,pageLabel,copied,failed]=locale?
   ['Kopyala','Sayfayı kopyala','Kopyalandı','Kopyalanamadı']:['Copy','Copy page','Copied','Copy failed']
  // The shell is ready before its async DocPreview chunk hydrates. This
  // offline fixture has no background network work after the lazy import.
  await page.goto(origin+path,{waitUntil:'networkidle'})
  const tablist=page.locator('#app[data-vue-ready=true] article [role=tablist]').first()
  await tablist.waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const tabs=tablist.getByRole('tab')
  await tabs.first().scrollIntoViewIfNeeded()
  await tabs.first().press('End')
  const selected=await tabs.last().getAttribute('aria-controls')
  const panel=page.locator('[role=tabpanel][id="'+selected+'"]')
  await panel.waitFor()
  assert(await tabs.last().evaluate(el=>el.matches(':focus-visible')&&el.getAttribute('aria-selected')==='true'))
  await page.keyboard.press('Tab')
  const copy=panel.getByRole('button'),status=panel.getByRole('status')
  await panel.getByRole('button',{name:copyLabel,exact:true}).waitFor()
  assert(await copy.evaluate(el=>el.matches(':focus-visible')))
  const pre=panel.locator('pre')
  const size=()=>panel.evaluate(el=>{
   const code=el.querySelector('pre')
   return [code.clientWidth,code.scrollWidth,el.clientWidth,el.clientHeight]
  })
  const initial=await size()
  assert(initial[0]>=initial[2]-36,'Do not float the copy button beside the code')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  const setMode=mode=>page.evaluate(m=>{window.testWrites.mode=m},mode)
  const expectStatus=(node,label)=>node.getByRole('status').filter({hasText:label}).waitFor({state:'attached'})
  await setMode('pending')
  await copy.press('Enter')
  await page.waitForFunction(()=>!!window.testWrites.finish)
  await setMode('denied')
  await copy.press('Enter')
  await expectStatus(panel,failed)
  await page.evaluate(async()=>{window.testWrites.finish();await new Promise(r=>requestAnimationFrame(r))})
  assert.equal(await status.textContent(),failed,'A stale success must not hide a later denial')
  assert.deepEqual(await size(),initial)
  await setMode('ok')
  await copy.press('Enter')
  await expectStatus(panel,copied)
  assert.equal(await page.evaluate(()=>window.testWrites.values.at(-1)),await pre.textContent())
  assert.deepEqual(await size(),initial,'Copy status must not reflow code')
  await page.keyboard.press('Tab')
  assert(await pre.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle!=='none'))
  if(width===320){
   const name=panel.getByText('glass-button-clear.vue',{exact:true})
   assert(await name.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1))
   assert(initial[1]>initial[0])
   await page.keyboard.press('ArrowRight')
   await page.waitForFunction(id=>document.getElementById(id).querySelector('pre').scrollLeft>0,selected)
  }
  await tabs.last().press('Home')
  assert(await tabs.first().evaluate(el=>el.matches(':focus-visible')&&el.getAttribute('aria-selected')==='true'))
  await panel.waitFor({state:'hidden'})

  const header=page.locator('article > header')
  const copyPage=header.getByRole('button')
  await header.getByRole('button',{name:pageLabel,exact:true}).waitFor()
  const md=path+'.md'
  const count=await page.evaluate(()=>window.testWrites.values.length)
  await page.route(origin+md,r=>r.fulfill({status:503,body:'Unavailable'}),{times:1})
  await copyPage.press('Enter')
  await expectStatus(header,failed)
  assert.equal(await page.evaluate(()=>window.testWrites.values.length),count)
  await copyPage.press('Enter')
  await expectStatus(header,copied)
  assert.equal(await page.evaluate(()=>window.testWrites.values.at(-1)),await readFile('dist'+md,'utf8'))
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  const inline=page.locator('article section > pre').first()
  const command=page.locator('article section div > code').filter({hasText:'npm ci && npm run dev'}).first()
  for(const sample of [inline,command]){
   const container=sample.locator('..')
   await container.getByRole('button',{name:copyLabel,exact:true}).press('Enter')
   await expectStatus(container,copied)
   assert.equal(await page.evaluate(()=>window.testWrites.values.at(-1)),await sample.textContent())
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  }
  // Even if a slow Markdown response resolves after cancellation, it must
  // never overwrite a command copied more recently from another button.
  const first=await page.evaluate(md=>{
   const original=window.fetch
   window.fetch=(url,...args)=>{
    if(new URL(url,location.href).pathname!==md)return original(url,...args)
    window.fetch=original
    return new Promise(resolve=>{
     window.testWrites.finishPage=()=>resolve(new Response('# Late page'))
    })
   }
   return window.testWrites.values.length
  },md)
  await copyPage.press('Enter')
  await page.waitForFunction(()=>!!window.testWrites.finishPage)
  await command.locator('..').getByRole('button').press('Enter')
  const written=await page.evaluate(async first=>{
   window.testWrites.finishPage()
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   return window.testWrites.values.slice(first)
  },first)
  assert.deepEqual(written,['npm ci && npm run dev'],'Late Markdown overwrote the latest copy')
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: EN/light and TR/dark at 320 and 768px, keyboard code scrolling, clipboard denial, out-of-order writes, Markdown failure and retry')
}finally{await browser?.close();await server.close()}
