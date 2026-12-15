import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'
import {flatTextContrast} from './flat-text-contrast.mjs'

// Check the painted, portaled surface. Neither page scrollWidth nor the closed
// trigger's bounds reveal a popup translated off screen or painted dark on dark.
async function checkPanel(panel, tag) {
 await panel.waitFor()
 const sample=await panel.evaluate(async el=>{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  const box=el.getBoundingClientRect(), css=getComputedStyle(el)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const luminance=()=>{
   const channels=[...ctx.getImageData(0,0,1,1).data].slice(0,3).map(n=>n/255)
   return channels.map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4)
    .reduce((l,c,i)=>l+c*[.2126,.7152,.0722][i],0)
  }
  // Test both backdrops, independent of the page content behind the panel.
  const contrast=['black','white'].map(under=>{
   ctx.fillStyle=under;ctx.fillRect(0,0,1,1)
   ctx.fillStyle=css.backgroundColor;ctx.fillRect(0,0,1,1)
   const bg=luminance()
   ctx.fillStyle=css.color;ctx.fillRect(0,0,1,1)
   const fg=luminance()
   return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)
  })
  return {inset:Math.min(box.left,box.top,innerWidth-box.right,innerHeight-box.bottom),
   ratio:Math.min(...contrast),blur:css.backdropFilter}
 })
 assert.ok(sample.inset>=7,tag+' must keep an 8 px viewport inset (allowing subpixel rounding): '+JSON.stringify(sample))
 assert.ok(sample.ratio>=4.5,tag+' must keep normal text readable: '+JSON.stringify(sample))
 assert.equal(sample.blur,'none',tag+' must not resample its backdrop in performance mode')
}

// A portaled menu inherits the user's rem, not any spacing limits in the
// trigger's ancestors. A visible label alone does not prove its state fits.
async function checkLargeMenu(browser,origin){
 const page=await browser.newPage({viewport:{width:320,height:720},isMobile:true,hasTouch:true,colorScheme:'dark',reducedMotion:'reduce'})
 try{
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const trigger=page.getByRole('button',{name:'下拉菜单',exact:true})
  await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await trigger.tap()
  const menu=page.getByRole('menu')
  await checkPanel(menu,'large-type dropdown')
  const markers=menu.getByText(/^(⌘R|✓|●)$/)
  assert.deepEqual(await markers.allTextContents(),['⌘R','✓','●'])
  assert(await markers.evaluateAll(nodes=>nodes.every(el=>{
   const r=el.getBoundingClientRect(),item=el.closest('[role^=menuitem]')
   return r.width>0&&r.left>=8&&r.right<=innerWidth-8&&item.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  })),'menu shortcuts and checked states must be visible in their rows')
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  await checkPanel(menu.filter({has:page.getByRole('menuitem',{name:'Archive',exact:true})}),'large-type submenu')
 }finally{await page.close()}
}

async function checkShortcut(page,menu,tag){
 await page.keyboard.press('Home')
 const first=menu.locator('[role=menuitem][data-highlighted]').filter({hasText:'Rename'})
 await first.waitFor()
 // List opacity transitions on entry. Measure its painted state, not a fade.
 await menu.evaluate(el=>Promise.all(el.getAnimations({subtree:true})
  .filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{}))).then(()=>null))
 const [sample]=await first.getByText('⌘R',{exact:true}).evaluateAll(flatTextContrast)
 assert(sample?.ratio>=4.5,tag+'highlighted shortcut contrast: '+sample?.ratio)
}

async function checkDemo(browser, origin, width, height, colorScheme){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,colorScheme,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(6000)
 const button=name=>page.getByRole('button',{name,exact:true})
 const tag=width+'×'+height+' '+colorScheme+' '
 const open=async trigger=>{
  await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await trigger.tap()
 }
 const focus=async trigger=>trigger.and(page.locator(':focus')).waitFor()
 try{
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready="true"]').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme)
  const dropdown=button('下拉菜单')
  await open(dropdown)
  const menu=page.getByRole('menu')
  await checkPanel(menu,tag+'dropdown')
  await checkShortcut(page,menu,tag)
  await page.keyboard.press('End')
  await page.keyboard.press('ArrowRight')
  const submenu=menu.filter({has:page.getByRole('menuitem',{name:'Archive',exact:true})})
  await checkPanel(submenu,tag+'submenu')
  await page.keyboard.press('ArrowLeft')
  await submenu.waitFor({state:'detached'})
  await focus(page.getByRole('menuitem',{name:'Move to…'}))
  await page.keyboard.press('Escape')
  await focus(dropdown)

  const popover=button('Popover')
  await open(popover)
  const outer=page.locator('[role=dialog][data-glass-popup]')
  await checkPanel(outer,tag+'popover')
  const inner=button('内层菜单')
  await inner.press('Enter')
  await checkPanel(menu,tag+'inner menu')
  await page.keyboard.press('Escape')
  // The old 620 ms optical hold left an inert modal above the popover, so
  // the second Escape never reached the outer layer.
  assert.equal(await page.locator('[role=menu][data-closed]').count(),0,tag+'closed modal must release its layer immediately')
  await focus(inner)
  await page.keyboard.press('Escape')
  await outer.waitFor({state:'detached'})
  await focus(popover)

  const dialog=button('打开对话框')
  await open(dialog)
  await checkPanel(page.getByRole('dialog',{name:'复杂弹层'}),tag+'dialog')
  const picker=page.getByRole('combobox',{name:'对话框内角色'})
  await picker.press('Enter')
  await checkPanel(page.getByRole('listbox'),tag+'nested select')
  await page.keyboard.press('Escape')
  await focus(picker)
  await page.keyboard.press('Escape')
  await focus(dialog)

  // A live notification stack must not take focus from a closing menu.
  // A subsequent, explicit visit must still come back to its trigger.
  await button('显示三条通知').press('Enter')
  await button('Show all 3 notifications').waitFor()
  await dropdown.press('Enter')
  await menu.and(page.locator(':focus-within')).waitFor()
  await page.keyboard.press('Escape')
  await focus(dropdown)
  await page.keyboard.press('F6')
  await focus(page.locator('[data-glass-toast]:not([inert])').first())
  await page.keyboard.press('F6')
  await focus(dropdown)
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

// With a low viewport (landscape or space left above a keyboard), merely
// focusing the correct action is not enough: it must fit on the modal surface.
async function checkShortDialog(browser,origin,width,height){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(5000)
 try{
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready="true"]').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const trigger=page.getByRole('button',{name:'打开对话框'})
  const dialog=page.getByRole('dialog',{name:'复杂弹层'})
  const picker=dialog.getByRole('combobox',{name:'对话框内角色'})
  const focus=el=>el.and(page.locator(':focus')).waitFor()
  const action=name=>dialog.getByRole('button',{name,exact:true})
  const location=async el=>{
   const point=await el.evaluate(e=>{
    const card=e.closest('[role=dialog]').getBoundingClientRect()
    const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
    return {x,y,inside:r.top>=card.top-1&&r.bottom<=card.bottom+1,hit:e.contains(document.elementFromPoint(x,y))}
   })
   assert.ok(point.inside&&point.hit,width+'×'+height+' clipped dialog action: '+JSON.stringify(point))
   return point
  }
  await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await trigger.tap()
  await focus(picker)
  const scroll=await page.evaluate(()=>scrollY)
  await page.keyboard.press('Enter')
  await page.getByRole('listbox').waitFor()
  await page.keyboard.press('Escape')
  await focus(picker)
  for(const name of ['保存','取消']){
   await page.keyboard.press('Tab')
   await focus(action(name))
   await location(action(name))
  }
  assert.equal(await page.evaluate(()=>scrollY),scroll)
  await page.keyboard.press('Enter')
  await dialog.waitFor({state:'detached'})
  await focus(trigger)
  await trigger.tap()
  await focus(picker)
  // Check touch scrolling separately; locator.tap() would auto-scroll.
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:width/2,y}]})
  await touch('touchStart',height-60)
  for(let y=height-72;y>=30;y-=12)await touch('touchMove',y)
  await touch('touchEnd')
  await page.waitForFunction(()=>{
   const panel=document.querySelector('[role=dialog]')
   return panel&&[...panel.querySelectorAll('button')].every(e=>e.getBoundingClientRect().bottom<=panel.getBoundingClientRect().bottom+1)
  })
  const {x,y}=await location(action('保存'))
  assert.equal(await page.evaluate(()=>scrollY),scroll)
  await page.touchscreen.tap(x,y)
  await dialog.waitFor({state:'detached'})
  await focus(trigger)
  assert.equal(await page.locator('footer output').textContent(),'Dialog confirmed')
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

const url='http://127.0.0.1:4193'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4193','--strictPort'],{stdio:'inherit'})
let browser
try{
 for(let i=0;i<60;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args})
 const page=await browser.newPage({viewport:{width:1120,height:900},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'/docs/dropdown-menu')
 // Prerendered controls are visible before the lazy route has hydrated.
 await page.locator('#app[data-vue-ready="true"]').waitFor()
 // The docs page mounts DocPreview asynchronously, after the router shell.
 // A real PopupAnchor installs this style in its mounted hook.
 await page.locator('style#liquid-glass-popup').waitFor({state:'attached'})
 const toolbar=page.locator('[role=toolbar][aria-label="Message actions"]')
 const more=toolbar.locator('button[aria-label="More"]')
 await more.press('Enter')
 const menu=page.getByRole('menu')
 await menu.waitFor()
 assert.equal(await more.getAttribute('aria-expanded'),'true')
 assert.ok(await toolbar.locator('canvas').count()>=1)
 await menu.getByRole('menuitem',{name:/Duplicate/}).click()
 await page.getByRole('status').getByText('Duplicate',{exact:true}).waitFor()
 // Reka returns focus in a later task to avoid stealing it from a newly
 // opened layer. Menu removal alone does not signal focus restoration.
 const returned=async()=>{
  await page.locator('[role=menu]').waitFor({state:'detached',timeout:1000})
  await more.and(page.locator(':focus')).waitFor({timeout:1000})
  assert.equal(await more.getAttribute('aria-expanded'),'false')
  assert.equal(await more.evaluate(el=>el===document.activeElement && !el.closest('[inert],[aria-hidden=true]')),true)
 }
 await returned()
 // Locator.press() would focus the trigger itself and mask a broken return.
 for(let i=0;i<2;i++){
  await page.keyboard.press('Enter')
  await menu.and(page.locator(':focus-within')).waitFor({timeout:3000})
  await page.keyboard.press('Escape')
  await returned()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: group-anchored menu returns focus after selection and repeated keyboard Escape')
 await page.close()
 for(const profile of [[320,748,'light'],[393,852,'dark'],[660,320,'dark']])await checkDemo(browser,url,...profile)
 console.log('PASS: touch and keyboard, overlay contrast, collision handling, nested Escape and toast coexistence at three phone sizes')
 await checkLargeMenu(browser,url)
 console.log('PASS: large-type dropdown shortcuts, checked states and nested menu boundaries')
 for(const size of [[640,220],[320,240]])await checkShortDialog(browser,url,...size)
 console.log('PASS: short dialogs retain reachable actions, nested keyboard focus and touch scrolling')
}finally{await browser?.close();server.kill()}
