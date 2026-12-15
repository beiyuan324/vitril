// Run against the production build. This changes Chromium's default text
// size, not the device pixel ratio or the page's CSS.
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
  const page=await browser.newPage({colorScheme:prefix?'dark':'light',reducedMotion:'reduce'})
  page.setDefaultTimeout(6500)
  page.on('pageerror',error=>errors.push(error.message))
  await page.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort())
  await page.addInitScript(()=>{
   sessionStorage.setItem('liquid-glass-entered','1')
   Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw new Error('Denied')}}})
  })
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
  const settle=()=>page.evaluate(async()=>{
   await document.fonts.ready
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  })
  const checkFocused=async locator=>{
   await settle()
   const result=await locator.evaluate(el=>{
    const r=el.getBoundingClientRect()
    if(el.matches(':focus-visible')&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
       el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)))return 'visible'
    return [el.getAttribute('aria-label')||el.innerText,document.activeElement?.innerText,r.toJSON()]
   })
   assert.equal(result,'visible',page.url()+' '+JSON.stringify(result))
  }
  const go=async(path,interactive=false)=>{
   await page.goto(origin+prefix+path,{waitUntil:interactive?'networkidle':'load'})
   await page.locator('#app[data-vue-ready=true]').waitFor()
   await settle()
   const {font,overflow}=await page.evaluate(()=>({
    font:getComputedStyle(document.documentElement).fontSize,
    overflow:document.documentElement.scrollWidth-innerWidth,
   }))
   assert.equal(font,'32px')
   assert.equal(overflow,0,prefix+path+' document overflows by '+overflow+'px')
  }
  const checkLabels=async()=>{
   const labels=page.locator('[data-glass-slide=label]')
   assert(await labels.count()>0)
   const clipped=await labels.evaluateAll(nodes=>nodes.filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).map(el=>el.innerText))
   assert.deepEqual(clipped,[],page.url()+' clipped slider labels: '+clipped.join(', '))
  }
  for(const [width,height] of [[320,670],[393,330],[768,900]]){
   await page.setViewportSize({width,height})
   await go('/docs/button',true)
   const header=page.getByRole('banner').first()
   const blocked=await header.locator('a:visible,button:visible').evaluateAll(nodes=>nodes.filter(el=>{
    const r=el.getBoundingClientRect()
    return r.left<0||r.right>innerWidth||!el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
   }).map(el=>el.getAttribute('aria-label')||el.innerText))
   assert.deepEqual(blocked,[])
   const menu=header.getByRole('button',{name:prefix?'Menü':'Menu',exact:true})
   await menu.press('Enter')
   const drawer=page.getByRole('dialog')
   await drawer.waitFor()
   assert(await drawer.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   const links=drawer.getByRole('link')
   assert.equal(await links.filter({hasText:/^Demo$/}).count(),1)
   for(const link of await links.all()){
    await page.keyboard.press('Tab')
    await checkFocused(link)
   }
   await page.keyboard.press('Escape')
   await drawer.waitFor({state:'hidden'})
   await checkFocused(menu)
   const tabs=page.locator('main [role=tablist]').first()
   const tab=tabs.getByRole('tab').first()
   assert.equal(await tab.evaluate(el=>getComputedStyle(el).fontSize),'26px')
   await tab.press('End')
   const code=tabs.getByRole('tab',{selected:true,name:prefix?'Kod':'Code'})
   await code.waitFor()
   await checkFocused(code)
   const panel=page.locator('main [role=tabpanel]:visible').first()
   const copy=panel.getByRole('button')
   await copy.press('Enter')
   await panel.getByText(prefix?'Kopyalanamadı':'Copy failed',{exact:true}).first().waitFor()
   await checkFocused(copy)
   const layout=await panel.evaluate(el=>{
    const file=el.querySelector('span[aria-hidden=true]')
    const button=el.querySelector('button')
    const pre=el.querySelector('pre')
    return file.clientWidth>=100&&file.scrollWidth<=file.clientWidth+1&&button.scrollWidth<=button.clientWidth+1&&
      pre.clientWidth>=220&&el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().right<=innerWidth
   })
   assert(layout,'Code toolbar at '+prefix+' '+width)
   await page.keyboard.press('Tab')
   const region=panel.getByRole('region')
   assert(await region.evaluate(el=>el===document.activeElement))
   await page.keyboard.press('ArrowRight')
   await page.waitForFunction(()=>document.activeElement.scrollLeft>0)
   assert.equal(await page.evaluate(()=>scrollX),0)
  }
  await page.setViewportSize({width:320,height:670})
  for(const path of ['/','/404','/sponsors','/changelog','/docs','/docs/unknown','/docs/accordion','/docs/dropdown-menu','/docs/input','/docs/menu','/docs/dialog','/docs/toast','/docs/slide-to-confirm']){
   await go(path,path==='/docs/slide-to-confirm')
   if(path==='/'||path==='/docs/slide-to-confirm')await checkLabels()
  }
  for(const path of ['/docs/checkbox','/docs/card']){
   await go(path,true)
   const boxes=page.getByRole('checkbox')
   assert(await boxes.count()>0)
   for(const box of await boxes.all()){
    if(await box.getAttribute('aria-checked')==='false')await box.press('Space')
    assert(await box.evaluate(el=>{
     const mark=el.querySelector('[aria-hidden=true]')
     return mark&&mark.clientWidth>0&&mark.clientHeight>0&&el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1
    }),path+' checkmark escapes its box')
    await box.press('Space')
    assert.equal(await box.getAttribute('aria-checked'),'false')
   }
  }
  await go('/docs/tabs',true)
  const range=page.getByRole('radiogroup',{name:'Range'}).first()
  assert.equal(await range.getAttribute('aria-orientation'),'vertical')
  await range.getByRole('radio',{checked:true}).press('End')
  await checkFocused(range.getByRole('radio',{name:'Year',checked:true}))
  for(const group of await page.locator('.bg-stage [role=radiogroup]').all()){
   assert(await group.evaluate(el=>{
    const box=el.closest('.bg-stage').getBoundingClientRect()
    const r=el.getBoundingClientRect()
    return r.left>=box.left&&r.right<=box.right
   }))
  }
  await page.setViewportSize({width:768,height:900})
  await settle()
  assert.equal(await range.getAttribute('aria-orientation'),'horizontal')
  assert.equal(await range.getByRole('radio',{name:'Year',checked:true}).count(),1)
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: doubled default type at 320/393/768: EN/TR keyboard menu, code copy failure, code scrolling, long labels, tabs and page width')
}finally{await browser?.close();await server.close()}
