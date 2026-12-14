import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'
import bundled from '@sparticuz/chromium'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4188','--strictPort'],{stdio:'inherit'})
const origin='http://127.0.0.1:4188'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
let browser
try{
 for(let i=0;i<50;i++){try{if((await fetch(origin)).ok)break}catch{}await wait(100)}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 const p=await browser.newPage({viewport:{width:1280,height:850},reducedMotion:'reduce'})
 p.setDefaultTimeout(12000)
 const errors=[]
 p.on('pageerror',e=>{ errors.push(e.message); console.error('PAGE ERROR:',e.message) })
 p.on('console',m=>{if(m.type()==='error')console.error(m.text())})
 await p.goto(origin+'/demo',{waitUntil:'domcontentloaded'})
 await p.getByRole('heading',{name:'液态玻璃实验台'}).waitFor().catch(async error=>{console.error('BODY', (await p.locator('body').innerText()).slice(0,1200));throw error})
 await p.getByRole('button',{name:'Publish',exact:true}).click()
 await p.getByRole('complementary',{name:'Notifications'}).getByText('Published',{exact:true}).waitFor()
 await p.getByRole('switch',{name:'在线'}).press('Space')
 assert.equal(await p.getByRole('switch',{name:'在线'}).getAttribute('aria-checked'),'false')
 await p.getByRole('checkbox',{name:'通知',exact:true}).press('Space')
 assert.equal(await p.getByRole('checkbox',{name:'通知',exact:true}).getAttribute('aria-checked'),'false')
 const range=p.getByRole('slider',{name:'亮度'})
 await range.press('ArrowRight')
 assert.equal(await range.getAttribute('aria-valuenow'),'47')
 await p.getByRole('slider',{name:'滑动确认发送'}).press('End')
 await p.getByRole('complementary',{name:'Notifications'}).getByText('Message sent',{exact:true}).waitFor()
 const input=p.getByRole('textbox',{name:'项目标题'})
 await input.fill('Temporary')
 await p.getByRole('button',{name:'Clear',exact:true}).click()
 assert.equal(await input.inputValue(),'')
 await p.getByRole('button',{name:'验证',exact:true}).click()
 assert.equal(await input.getAttribute('aria-invalid'),'true')
 const search=p.getByRole('combobox',{name:'联想搜索'})
 await search.fill('Ada')
 await p.getByRole('option',{name:/Ada Lovelace/}).waitFor()
 await search.press('Enter')
 assert.equal(await search.inputValue(),'')
 const select=p.getByRole('combobox',{name:'角色',exact:true})
 await select.click()
 await p.getByRole('option',{name:'Admin',exact:true}).click()
 await select.getByText('Admin',{exact:true}).waitFor()
 await p.getByRole('button',{name:'打开对话框',exact:true}).click()
 const dialog=p.getByRole('dialog',{name:'复杂弹层'})
 await dialog.waitFor()
 await dialog.getByRole('combobox',{name:'对话框内角色'}).click()
 await p.getByRole('option',{name:'Viewer',exact:true}).click()
 await dialog.getByRole('button',{name:'取消',exact:true}).click()
 await dialog.waitFor({state:'hidden'})
 await p.getByRole('button',{name:'带子菜单',exact:true}).click()
 const submenu=p.getByRole('menuitem',{name:'Move to…'})
 await submenu.hover()
 await p.getByRole('menuitem',{name:'Archive',exact:true}).click()
 await p.getByRole('button',{name:'外观',exact:true}).click()
 await p.getByText('带半透明背景、键盘导航和动态高度的内容。',{exact:true}).waitFor()
 const minute=p.getByRole('spinbutton',{name:'Minute'})
 await minute.press('ArrowUp')
 assert.equal(await minute.getAttribute('aria-valuetext'),'35')
 await p.getByRole('button',{name:'Next slide',exact:true}).click()
 assert.equal(await p.getByRole('radio',{name:'Mist',exact:true}).getAttribute('aria-checked'),'true')
 await p.getByRole('button',{name:'密度：8',exact:true}).click()
 assert.equal(await p.locator('[data-showcase-scene]').getByRole('button',{name:/^Layer \d+$/}).count(),30)
 const stress=p.locator('[data-showcase-scene]')
 const coreTabs=p.getByRole('radiogroup',{name:'View',exact:true})
 const stressTabs=stress.getByRole('radiogroup',{name:'Scene range',exact:true})
 const coreBefore=await coreTabs.locator('[aria-checked=true]').getAttribute('data-value')
 const day=stressTabs.getByRole('radio',{name:'Day',exact:true})
 await day.click()
 assert.equal(await day.getAttribute('aria-checked'),'true')
 await day.press('ArrowRight')
 assert.equal(await stressTabs.getByRole('radio',{name:'Week',exact:true}).getAttribute('aria-checked'),'true')
 assert.equal(await coreTabs.locator('[aria-checked=true]').getAttribute('data-value'),coreBefore)
 const month=stressTabs.getByRole('radio',{name:'Month',exact:true})
 await month.click()
 await stress.getByRole('button',{name:'密度：30',exact:true}).click()
 assert.equal(await stress.getByRole('button',{name:/^Layer \d+$/}).count(),8)
 await stress.getByRole('button',{name:'密度：8',exact:true}).click()
 assert.equal(await stress.getByRole('button',{name:/^Layer \d+$/}).count(),30)
 assert.equal(await month.getAttribute('aria-checked'),'true','Selected tab survives density changes')
 const scrollBox=stress.getByRole('region',{name:'渲染压力滚动区'})
 await scrollBox.focus()
 await p.keyboard.press('PageDown')
 await p.waitForFunction(()=>document.querySelector('[aria-label="渲染压力滚动区"]').scrollTop>0)
 const stickyBar=stress.locator('[data-stress-tabs-bar]')
 await scrollBox.evaluate(box=>{box.scrollTop=Math.max(box.scrollTop,80)})
 await p.waitForFunction(()=>{
  const bar=document.querySelector('[data-stress-tabs-bar]')
  const pane=bar?.parentElement
  if(!pane || pane.scrollTop<40 || getComputedStyle(bar).position!=='sticky')return false
  const offset=bar.getBoundingClientRect().top-pane.getBoundingClientRect().top
  const css=getComputedStyle(pane)
  return offset>=-1 && offset<=parseFloat(css.paddingTop)+parseFloat(css.borderTopWidth)+2
 })
 assert.ok((await stickyBar.boundingBox()).height>0,'Tabs remain visible at the top while the cards scroll')
 await scrollBox.evaluate(box=>box.scrollTop=0)
 // Put a previously visible button directly behind the sticky tabs. Tabbing
 // back from the next button must reveal it instead of leaving focus obscured.
 const firstLayer=stress.getByRole('button',{name:'Layer 1',exact:true})
 const secondLayer=stress.getByRole('button',{name:'Layer 2',exact:true})
 await secondLayer.focus()
 await scrollBox.evaluate(box=>{
  const first=box.querySelector('[data-scene-card="1"] button')
  box.scrollTop+=first.getBoundingClientRect().top-box.getBoundingClientRect().top-12
 })
 await p.keyboard.press('Shift+Tab')
 assert.equal(await firstLayer.evaluate(button=>document.activeElement===button),true)
 await p.waitForFunction(()=>{
  const bar=document.querySelector('[data-stress-tabs-bar]')
  const active=document.activeElement
  if(!active?.closest('[data-scene-card="1"]'))return false
  return active.getBoundingClientRect().top>=bar.getBoundingClientRect().bottom+2
 },null,{timeout:3000})
 await scrollBox.evaluate(box=>box.scrollTop=0)
 await scrollBox.hover()
 await p.mouse.wheel(0,300)
 await p.waitForFunction(()=>document.querySelector('[aria-label="渲染压力滚动区"]').scrollTop>0)
 await stress.getByRole('button',{name:'Layer 30',exact:true}).click()
 await p.locator('footer output').getByText('Layer 30',{exact:true}).waitFor()
 await p.getByRole('button',{name:'触发全页波纹',exact:true}).click()
 await p.locator('.aurora-alt').waitFor()
 assert.deepEqual(errors,[])
 const mobile=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 await mobile.goto(origin+'/demo',{waitUntil:'domcontentloaded'})
 await mobile.getByRole('heading',{name:'液态玻璃实验台'}).waitFor()
 assert.equal(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 await mobile.setViewportSize({width:320,height:748})
 await mobile.getByRole('button',{name:'切换深色',exact:true}).click()
 await mobile.waitForFunction(()=>{
  const root=document.documentElement
  return root.dataset.theme==='dark' && getComputedStyle(root).colorScheme==='dark'
 })
 await mobile.reload()
 await mobile.getByRole('button',{name:'切换浅色',exact:true}).waitFor()
 assert.equal(await mobile.evaluate(()=>getComputedStyle(document.documentElement).colorScheme),'dark')
 for(const [role,name] of [['slider','亮度'],['switch','在线'],['checkbox','通知']]){
  const control=mobile.locator('#forms').getByRole(role,{name,exact:true})
  assert.equal(await control.locator('canvas').count(),0,'The performance '+name+' control must not mount its optical canvas')
 }
 const titleField=mobile.getByRole('textbox',{name:'项目标题'})
 const titleFits=await titleField.evaluate(input=>{
  const field=input.closest('[data-glass-host]'), form=input.closest('form')
  return field.getBoundingClientRect().right<=form.getBoundingClientRect().right+1
 })
 assert.equal(titleFits,true,'The title field and its Clear button must fit at 320 px')
 const clearTitle=mobile.locator('#forms form').getByRole('button',{name:'Clear'})
 await clearTitle.click()
 assert.equal(await titleField.inputValue(),'')
 const narrowStress=mobile.locator('[data-showcase-scene]')
 await narrowStress.getByRole('button',{name:'密度：8',exact:true}).click()
 const narrowBox=narrowStress.getByRole('region',{name:'渲染压力滚动区'})
 assert.equal(await narrowBox.evaluate(box=>box.scrollWidth<=box.clientWidth+1),true,'320 px dark scroller must not overflow horizontally')
 const lastLayer=narrowStress.getByRole('button',{name:'Layer 30',exact:true})
 await lastLayer.click()
 await mobile.locator('footer output').getByText('Layer 30',{exact:true}).waitFor()
 assert.equal(await lastLayer.evaluate(button=>{
  const b=button.getBoundingClientRect(),card=button.closest('[data-scene-card]').getBoundingClientRect()
  return b.left>=card.left && b.right<=card.right
 }),true,'Last card button must remain within its card')
 console.log('PASS: demo desktop + phone viewport; async, keyboard, form, select, nested modal, submenu, accordion, date reel, carousel, keyboard/wheel scrolling, 30-card scene at 320 px dark, sweep')
}finally{await browser?.close();server.kill()}
