// Run against a production build: npm run build && node scripts/docs-layout-test.mjs
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const viewports=[[320,568],[393,852],[568,240],[768,900],[1280,800]]
const examples=['tabs','card','badge','select','search','input','slide-to-confirm','accordion']
const server=await preview({configFile:false,preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({reducedMotion:'reduce'})
 const failures=[]
 page.on('pageerror',e=>failures.push(String(e)))
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 const settle=()=>page.evaluate(async()=>{
  await document.fonts.ready
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 })
 // Decorative grids intentionally extend beyond a stage. Check the actual
 // controls, labels and expanded content against the clipping rectangle.
 async function check(label){
  await settle()
  const issues=await page.locator('main .bg-stage').evaluateAll(stages=>{
   const errors=[]
   if(!stages.length)errors.push('no preview stages')
   if(document.documentElement.scrollWidth>innerWidth)errors.push('page overflow')
   for(const [index,stage] of stages.entries()){
    const box=stage.getBoundingClientRect()
    for(const item of stage.querySelectorAll(':scope > *, [data-glass-host], button, input, [role=option], p, h3')){
     const r=item.getBoundingClientRect()
     if(!r.width||!r.height||item.closest('[inert],[aria-hidden=true],.sr-only')||getComputedStyle(item).visibility==='hidden')continue
     const name=item.getAttribute('aria-label')||item.textContent.trim().slice(0,20)
     const pad=item.matches('button,input,[role=radio]')?2:0
     if(r.left<box.left+pad-0.5||r.right>box.right-pad+0.5||r.top<box.top+pad-0.5||r.bottom>box.bottom-pad+0.5)
      errors.push('stage '+index+' clips '+name)
     if(item.matches('h3,p')&&item.scrollWidth>item.clientWidth+1)errors.push('text overflows: '+name)
    }
    const slide=stage.querySelector('[data-glass-slide=label]')
    if(slide&&slide.scrollWidth>slide.clientWidth+1)errors.push('slide label does not fit')
   }
   return errors
  })
  for(const issue of issues)failures.push(label+': '+issue)
 }
 for(const [locale,theme] of [['','light'],['/tr','dark']]){
  await page.emulateMedia({colorScheme:theme})
  for(const slug of examples){
   const path=locale+'/docs/'+slug
   await page.setViewportSize({width:320,height:568})
   await page.goto(origin+path)
   await page.locator('#app[data-vue-ready=true] main .bg-stage').first().waitFor()
   assert.equal(await page.locator('html').getAttribute('data-theme'),theme)
   await check(path+' 320 resting')
   const stage=page.locator('main .bg-stage').first()
   if(slug==='tabs'){
    for(const group of await page.locator('.bg-stage [role=radiogroup]').all()){
     await group.getByRole('radio',{checked:true}).press('End')
     const last=group.getByRole('radio').last()
     assert.equal(await last.getAttribute('aria-checked'),'true')
     assert(await last.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).boxShadow!=='none'))
    }
   }
   if(slug==='accordion'){
    await stage.getByRole('button',{name:'Shahada'}).press('Enter')
    await stage.getByRole('region',{name:'Shahada'}).waitFor()
   }
   if(slug==='search'){
    await stage.getByRole('combobox').fill('a')
    await stage.getByRole('option').first().waitFor()
   }
   if(slug==='input'){
    const input=stage.getByRole('textbox')
    await input.fill('glass')
    await input.press('Tab')
    assert(await stage.getByRole('button',{name:'Clear'}).evaluate(el=>el.matches(':focus-visible')))
   }
   for(const [width,height] of viewports){
    await page.setViewportSize({width,height})
    await check(path+' '+width+'x'+height)
   }
  }
 }
 assert.deepEqual(failures,[])
 console.log('PASS: '+examples.length+' docs examples at '+viewports.length+' sizes in EN/light and TR/dark, including keyboard focus and expanded states')
} finally {
 await browser?.close()
 await server.close()
}
