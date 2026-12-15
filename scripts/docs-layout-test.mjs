// Run against a production build: npm run build && node scripts/docs-layout-test.mjs
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { flatTextContrast } from './flat-text-contrast.mjs'

const viewports=[[320,568],[393,852],[568,240],[768,900],[1280,800]]
const examples=['button','tabs','card','badge','select','search','input','slide-to-confirm','accordion']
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
 async function checkNavigation(locale){
  await page.setViewportSize({width:320,height:568})
  await page.goto(origin+locale+'/')
  const header=page.locator('#app[data-vue-ready=true] header').first()
  await header.waitFor()
  await page.evaluate(()=>window.scrollTo({top:280,behavior:'instant'}))
  await settle()
  if(!await header.evaluate(el=>Math.abs(el.getBoundingClientRect().top)<1 &&
   getComputedStyle(el).backgroundColor===getComputedStyle(el.parentElement).backgroundColor))
   failures.push(locale+'/ sticky navigation does not cover underlying text')
  await page.setViewportSize({width:1024,height:240})
  const trigger=header.locator('nav button').first()
  const links=header.locator('nav li ul a')
  for(const top of [0,280]){
   await page.evaluate(y=>window.scrollTo({top:y,behavior:'instant'}),top)
   await settle()
   await trigger.press('Enter')
   await links.first().waitFor()
   await trigger.press('ArrowDown')
   await links.first().and(page.locator(':focus')).waitFor()
   const count=await links.count()
   assert(count>1)
   for(let i=0;i<count;i++){
    if(i)await page.keyboard.press('Tab')
    await settle()
    const visible=await links.nth(i).evaluate(el=>{
     const r=el.getBoundingClientRect()
     return el.matches(':focus-visible')&&r.top>=2&&r.bottom<=innerHeight-2&&
      el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    })
    if(!visible)failures.push(locale+'/ short desktop menu hides focused link '+i+' at scroll '+top)
   }
   await page.keyboard.press('Escape')
   await links.first().waitFor({state:'hidden'})
   if(!await trigger.evaluate(el=>document.activeElement===el))failures.push(locale+'/ menu lost trigger focus')
  }
 }

 // Measure the examples' own foreground/background choices separately from
 // the defaults. Exclude the decorative gradient scrim from flat-color checks.
 async function checkContrast(slug,path){
  const previews=page.locator('main .bg-stage')
  const sample={
   search:[previews.locator('.liquid-search input + span[aria-hidden=true]'),1],
   badge:[previews.locator('[data-glass-badge] .truncate').or(previews.getByText(/^[MS]$/)),27],
   button:[previews.getByRole('button',{name:/^(?:Save|Clear|blue|rose|white|sm|md|lg|xl)$/}),11],
   tabs:[previews.locator('[role=radiogroup][aria-orientation=vertical] + div p:last-child'),1],
   'slide-to-confirm':[previews.getByRole('button',{name:'Snooze',exact:true}),1],
  }[slug]
  if(!sample)return
  const [labels,count]=sample
  const values=await labels.evaluateAll(flatTextContrast)
  if(values.length!==count)failures.push(path+': expected '+count+' contrast samples, got '+values.length)
  for(const {label,ratio} of values)if(!label||!(ratio>=4.5))
   failures.push(path+': '+label+' contrast '+ratio.toFixed(2)+':1')
  if(slug==='search'){
   const {matches,fits}=await labels.evaluate(el=>{
    const code=el.closest('[role=tabpanel]').parentElement.querySelector('pre code').textContent
    return {matches:code.includes('placeholder="'+el.previousElementSibling.placeholder+'"'),fits:el.firstElementChild.offsetWidth<=el.clientWidth+1}
   })
   if(!matches)failures.push(path+': placeholder differs from the copyable example')
   if(!fits)failures.push(path+': resting placeholder clipped')
  }
  if(slug==='badge'){
   const clipped=await labels.evaluateAll(elements=>elements.filter(label=>label.scrollWidth>label.clientWidth+1).map(label=>label.innerText))
   if(clipped.length)failures.push(path+': clipped badge labels: '+clipped.join(', '))
   const icons=previews.getByText(/^[MS]$/)
   const clear=await icons.evaluateAll(items=>items.filter(icon=>{
    const range=document.createRange()
    range.selectNodeContents(icon)
    const pill=icon.parentElement.querySelector('[data-glass-badge]').getBoundingClientRect()
    return pill.bottom<=range.getBoundingClientRect().top+1
   }).length)
   if(clear!==8)failures.push(path+': only '+clear+'/8 initials clear their status badge')
  }
  if(slug==='slide-to-confirm'){
   await previews.getByRole('slider',{name:'Slide to stop'}).press('Shift+Tab')
   assert(await labels.evaluate(el=>{
    const frame=el.closest('.bg-stage').getBoundingClientRect()
    const box=el.getBoundingClientRect()
    return el.matches(':focus-visible')&&getComputedStyle(el).boxShadow!=='none'&&
     box.left>=frame.left+4&&box.right<=frame.right-4&&box.top>=frame.top+4&&box.bottom<=frame.bottom-4
   }),'Snooze focus ring must be visible inside the preview')
  }
 }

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
     // A tile trigger extends 4px into each gutter for its inset focus ring.
     // Its heading's scrollWidth includes that padding, not just the label.
     if(item.matches('[data-glass-accordion][data-variant=tiles] h3:has(> [data-glass-accordion-title])')){
      const trigger=item.querySelector(':scope > [data-glass-accordion-title]')
      const label=trigger.querySelector(':scope > span')
      const card=trigger.closest('[data-glass-accordion-item]')
      const fits=(inner,outer)=>inner.left>=outer.left-.5&&inner.right<=outer.right+.5&&inner.top>=outer.top-.5&&inner.bottom<=outer.bottom+.5
      if(!fits(trigger.getBoundingClientRect(),card.getBoundingClientRect()))errors.push('tile clips trigger: '+name)
      if(trigger.scrollWidth>trigger.clientWidth+1||label.scrollWidth>label.clientWidth+1||!fits(label.getBoundingClientRect(),r))
       errors.push('text overflows: '+name)
     }else if(item.matches('h3,p')&&item.scrollWidth>item.clientWidth+1)errors.push('text overflows: '+name)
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
  await checkNavigation(locale)
  for(const slug of examples){
   const path=locale+'/docs/'+slug
   await page.setViewportSize({width:320,height:568})
   await page.goto(origin+path)
   await page.locator('#app[data-vue-ready=true] main .bg-stage').first().waitFor()
   assert.equal(await page.locator('html').getAttribute('data-theme'),theme)
   await check(path+' 320 resting')
   await checkContrast(slug,path)
   if(slug==='badge'){
    const cdp=await page.context().newCDPSession(page)
    await cdp.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
    await check(path+' 320 enlarged')
    assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).fontSize),'32px')
    await checkContrast(slug,path+' 320 enlarged')
    await cdp.send('Page.setFontSizes',{fontSizes:{standard:16,fixed:13}})
    await cdp.detach()
   }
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
 console.log('PASS: '+examples.length+' docs examples at '+viewports.length+' sizes in EN/light and TR/dark, including label contrast, short-screen navigation, keyboard focus and expanded states')
} finally {
 await browser?.close()
 await server.close()
}
