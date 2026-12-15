// Keep the demo's validation result visible without consuming the transient
// GlassInput error or changing its existing accessible description.
// Pass --offline to check the same interaction in the standalone demo.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {offlineOutput} from './offline-output.mjs'

const offline=process.argv.includes('--offline')
const server=offline?null:await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin=offline?null:'http://127.0.0.1:'+server.httpServer.address().port
const url=offline?pathToFileURL(offlineOutput).href:origin+'/demo'
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 const results=[]
 const configs=[{width:320,px:32},{width:393,px:32},{width:1280,px:16}]
 for(const colorScheme of ['light','dark'])for(const forcedColors of ['none','active']){
  const passed=await Promise.all(configs.map(async({width,px})=>{
   const page=await browser.newPage({viewport:{width,height:800},colorScheme,forcedColors,reducedMotion:'reduce',hasTouch:width===393})
   page.on('pageerror',e=>errors.push(e.message))
   try{
    const id=width+' '+colorScheme+' '+forcedColors
    page.setDefaultTimeout(6500)
    if(offline)await page.context().setOffline(true)
    else await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Page.setFontSizes',{fontSizes:{standard:px,fixed:px*13/16}})
    await page.goto(url,{waitUntil:'domcontentloaded'})
    await page.locator(offline?'#app[data-v-app]':'#app[data-vue-ready=true]').waitFor()
    await page.evaluate(()=>document.fonts.ready.then(()=>null))
    assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).fontSize),px+'px',id+' default text size')
    const form=page.locator('#forms form')
    const field=form.getByRole('textbox',{name:'项目标题'})
    const submit=form.getByRole('button',{name:'验证',exact:true})
    const pill=form.locator('span[aria-hidden=true]').filter({hasText:'项目标题不能为空'})
    const status=form.getByText('标题必填',{exact:true})
    // Compare action geometry relative to its own form, independent of
    // browser adjustments to scrolling during keyboard or pointer focus.
    const target=()=>submit.evaluate(e=>{
     const a=e.getBoundingClientRect(),b=e.form.getBoundingClientRect()
     return [a.left-b.left,a.top-b.top,a.width,a.height]
    })
    await field.press('ControlOrMeta+a')
    await field.press('Backspace')
    assert.equal(await field.inputValue(),'')
    assert.equal(await status.count(),0,id+' pristine field')
    const before=await target()
    if(width===320)await field.press('Enter')
    else if(width===393)await submit.tap()
    else await submit.click()
    await field.and(page.locator(':focus[aria-invalid=true]')).waitFor()
    await pill.waitFor()
    await pill.waitFor({state:'detached'})
    assert.equal(await field.getAttribute('aria-invalid'),'true',id+' native error still applies')
    assert.equal(await status.count(),1,id+' no visible status after the error pill dismissed')
    assert(await status.isVisible())
    assert.equal(await status.getAttribute('aria-hidden'),'true','do not announce a duplicate status')
    const named=await field.evaluate(e=>(e.getAttribute('aria-describedby')??'').split(/\s+/).map(id=>document.getElementById(id)?.textContent?.trim()).filter(Boolean))
    assert.deepEqual(named,['项目标题不能为空'])
    assert.equal(await form.getByRole('status').count(),1)
    const visibleGeometry=await status.evaluate(e=>{
     const r=e.getBoundingClientRect(),f=e.closest('form').getBoundingClientRect(),card=e.closest('.demo-cell').getBoundingClientRect()
     const s=e.closest('form').querySelector('button[type=submit]').getBoundingClientRect()
     const range=document.createRange()
     range.selectNodeContents(e)
     const text=[...range.getClientRects()]
     return {inside:text.every(t=>t.left>=f.left-1&&t.right<=f.right+1&&t.top>=card.top&&t.bottom<=card.bottom),
      lines:text.length,h:r.height,hit:r.left>=s.right+1,pointer:getComputedStyle(e).pointerEvents}
    })
    assert(visibleGeometry.inside&&visibleGeometry.hit&&visibleGeometry.h>0&&visibleGeometry.pointer==='none',id+' status is clipped or covers Submit '+JSON.stringify(visibleGeometry))
    assert.deepEqual(await target(),before,id+' status moved Submit')
    await field.press('Space')
    assert(await field.evaluate(e=>e.validity.patternMismatch))
    assert(await status.isVisible(),id+' spaces are not a correction')
    await field.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await field.press('Backspace')
    await field.press('l')
    assert.equal(await field.inputValue(),'l')
    await status.waitFor({state:'detached'})
    assert.equal(await field.getAttribute('aria-invalid'),null)
    await field.press('Enter')
    assert.equal(await status.count(),0)
    assert.deepEqual(await target(),before,id+' correction moved Submit')
    assert(await field.evaluate(e=>e.matches(':focus-visible')&&getComputedStyle(e.parentElement).outlineStyle==='solid'),id+' field lost keyboard outline')
    return id+' '+visibleGeometry.lines+' line(s)'
   }finally{await page.close()}
  }))
  results.push(...passed)
 }
 assert.deepEqual(errors,[])
 console.log('PASS: visible form validation after auto-dismiss; stable target, real key/pointer/touch, single accessible reason at '+results.join(', '))
}finally{await browser?.close();await server?.close()}
