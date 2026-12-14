import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'
import bundled from '@sparticuz/chromium'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4188','--strictPort'],{stdio:'inherit'})
const origin='http://127.0.0.1:4188'
const wait=ms=>new Promise(r=>setTimeout(r,ms))
// Isolate the clock from the other demo checks. Reduced motion can remove
// the animation but must not turn a deliberate hold into a single key tap.
async function checkSlideHold(browser,motion){
 const page=await browser.newPage({viewport:{width:393,height:852},reducedMotion:motion})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(8000)
 try{
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready="true"]').waitFor()
  const slide=page.getByRole('slider',{name:'滑动确认发送'})
  await slide.scrollIntoViewIfNeeded()
  await slide.focus()
  const now=Date.now()
  await page.clock.install({time:new Date(now)})
  await page.clock.pauseAt(new Date(now+1000))
  const snapshot=()=>slide.evaluate(el=>[el.dataset.state,el.getAttribute('aria-valuenow'),el.getAttribute('aria-busy')])
  for(const key of ['Space','Enter']){
   await page.keyboard.down(key)
   await page.clock.runFor(120)
   await page.keyboard.up(key)
   await page.clock.runFor(1100)
   assert.deepEqual(await snapshot(),['idle','0','false'],motion+' short '+key+' must not submit')
  }
  await page.keyboard.down('Enter')
  await page.clock.runFor(200)
  await page.keyboard.press('Tab')
  await page.clock.runFor(1100)
  await page.keyboard.up('Enter')
  assert.deepEqual(await snapshot(),['idle','0','false'],motion+' losing focus must cancel a hold')
  assert.notEqual(await page.locator('footer output').textContent(),'Slide confirmed')
  await slide.focus()
  await page.keyboard.down('Space')
  await page.clock.runFor(1300)
  await page.keyboard.up('Space')
  assert.deepEqual(await snapshot(),['pending','100','true'],motion+' a full hold must submit')
  await page.clock.runFor(1000)
  assert.equal(await page.locator('footer output').textContent(),'Slide confirmed')
  assert.equal(await page.getByText('Message sent',{exact:true}).count(),1,'One hold must submit only once')
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}
async function checkActionLayout(page,state){
 const sample=await page.getByRole('button',{name:/^Publish/}).evaluate(async el=>{
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  const caption=el.querySelector('.invisible').nextElementSibling.getBoundingClientRect()
  const icon=el.querySelector('[data-glass-drop] svg').getBoundingClientRect()
  const separator=el.querySelector('[data-glass-fallback]')?.getBoundingClientRect()
  return {state:el.dataset.state,gap:icon.left-caption.right,
   divider:separator ? separator.left-caption.right : null,
   edge:el.getBoundingClientRect().right-icon.right}
 })
 assert.equal(sample.state,state)
 assert.ok(sample.gap>=4 && sample.edge>=4,'Action text must not run below the icon: '+JSON.stringify(sample))
 if(state==='idle')assert.ok(sample.divider>=4,'Idle divider must be after the label: '+JSON.stringify(sample))
}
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
 await p.locator('#app[data-vue-ready="true"]').waitFor()
 await checkActionLayout(p,'idle')
 await p.getByRole('button',{name:'Publish',exact:true}).click()
 await p.getByRole('complementary',{name:'Notifications'}).getByText('Published',{exact:true}).waitFor()
 await checkActionLayout(p,'success')
 await p.getByRole('switch',{name:'在线'}).press('Space')
 assert.equal(await p.getByRole('switch',{name:'在线'}).getAttribute('aria-checked'),'false')
 await p.getByRole('checkbox',{name:'通知',exact:true}).press('Space')
 assert.equal(await p.getByRole('checkbox',{name:'通知',exact:true}).getAttribute('aria-checked'),'false')
 const range=p.getByRole('slider',{name:'亮度'})
 const counter=p.locator('#core .t-reel')
 const firstCell=await counter.locator('.t-reel-digit').first().elementHandle()
 await range.press('ArrowRight')
 assert.equal(await range.getAttribute('aria-valuenow'),'47')
 await p.locator('#core .t-reel + .sr-only').getByText('47',{exact:true}).waitFor({state:'attached'})
 assert.equal(await firstCell.evaluate(el=>el.isConnected),true,'A same-width value change must keep its existing drum nodes')
 await range.press('End')
 await p.locator('#core .t-reel + .sr-only').getByText('100',{exact:true}).waitFor({state:'attached'})
 assert.equal(await counter.locator('.t-reel-col').count(),3,'The counter must reflow when a digit is added')
 assert.equal(await counter.locator('.t-reel-digit[style*="opacity: 1"]').allTextContents().then(d=>d.join('')),'100')
 await p.getByRole('slider',{name:'滑动确认发送'}).press('End')
 await p.getByRole('complementary',{name:'Notifications'}).getByText('Message sent',{exact:true}).waitFor()
 const input=p.getByRole('textbox',{name:'项目标题'})
 await input.fill('Temporary')
 await p.getByRole('button',{name:'Clear',exact:true}).click()
 assert.equal(await input.inputValue(),'')
 await p.getByRole('button',{name:'验证',exact:true}).click()
 assert.equal(await input.getAttribute('aria-invalid'),'true')
 const pill=p.locator('#forms form span[aria-hidden="true"]').filter({hasText:'项目标题不能为空'})
 const description=()=>input.evaluate(field=>(field.getAttribute('aria-describedby')||'').split(/\s+/)
  .map(id=>document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' '))
 await pill.waitFor({state:'visible'})
 await pill.waitFor({state:'detached'})
 assert.equal(await input.getAttribute('aria-invalid'),'true','Hiding a pill does not correct the field')
 assert.equal(await description(),'项目标题不能为空','The error reason must outlive the auto-dismissed visual pill')
 assert.equal(await input.evaluate(field=>field===document.activeElement),true,'Invalid submit must return focus to the field')
 await input.press('Enter')
 await pill.waitFor({state:'visible'})
 await input.fill('   ')
 assert.equal(await input.evaluate(field=>field.validity.patternMismatch),true,'The native validation rule must reject whitespace')
 assert.equal(await input.getAttribute('aria-invalid'),'true','Whitespace alone does not correct an empty title')
 await input.fill('Liquid Glass')
 await pill.waitFor({state:'detached'})
 assert.equal(await input.getAttribute('aria-invalid'),null)
 assert.equal(await input.getAttribute('aria-describedby'),null,'Remove the error reference once the title is valid')
 assert.equal(await p.locator('#forms form [role="status"]').textContent(),'')
 await input.press('Enter')
 await p.locator('footer output').getByText('Form valid',{exact:true}).waitFor({state:'attached'})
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
 assert.equal(await day.evaluate(tab=>getComputedStyle(tab).transitionDuration),'0s','Performance tabs apply text color immediately')

 const originalHighlight=await stressTabs.locator('[data-glass-highlight]').elementHandle()
 const checkHighlight=async()=>assert.equal(await stressTabs.evaluate(group=>{
  const markers=group.querySelectorAll('[data-glass-highlight]')
  const checked=group.querySelector('[role=radio][aria-checked=true]')
  if(markers.length!==1||!checked||markers[0].parentElement!==checked)return false
  const marker=markers[0],box=marker.getBoundingClientRect(),tab=checked.getBoundingClientRect()
  return marker.getAttribute('aria-hidden')==='true'&&getComputedStyle(marker).visibility==='visible'&&
   box.width>0&&box.height>0&&['top','left','right','bottom'].every(k=>Math.abs(box[k]-tab[k])<.5)
 }),true,'Exactly one visible highlight must match the checked tab geometry')
 await day.click()
 assert.equal(await day.getAttribute('aria-checked'),'true')
 await checkHighlight()
 assert.equal(await originalHighlight.evaluate(el=>el.isConnected&&!el.hasAttribute('data-glass-highlight')&&
  getComputedStyle(el).visibility==='hidden'),true,'The old highlight must remain mounted but inactive')
 await day.press('ArrowRight')
 await checkHighlight()
 assert.equal(await originalHighlight.evaluate(el=>el.hasAttribute('data-glass-highlight')),true,'Reuse the same highlight for keyboard navigation')
 await originalHighlight.dispose()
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
 // A fixed-width control can intrude into the card's padding without a page scrollbar.
 const selectOverflow=(trigger,selector)=>{
  const parent=trigger.closest(selector), css=getComputedStyle(parent)
  return trigger.offsetWidth-parent.clientWidth+parseFloat(css.paddingLeft)+parseFloat(css.paddingRight)
 }
 const narrowRole=mobile.getByRole('combobox',{name:'角色',exact:true})
 await narrowRole.scrollIntoViewIfNeeded()
 assert.ok(await narrowRole.evaluate(selectOverflow,'.demo-cell')<=1,'The role picker must stay inside the card padding at 320 px')
 const roleGap=await narrowRole.evaluate(trigger=>{
  const search=trigger.closest('.demo-cell').querySelector('.liquid-search')
  return trigger.parentElement.getBoundingClientRect().top-search.getBoundingClientRect().bottom
 })
 assert.ok(roleGap>=12,'GlassSelect must apply the caller’s top spacing below search')
 await mobile.getByRole('button',{name:'打开对话框',exact:true}).click()
 const narrowDialog=mobile.getByRole('dialog',{name:'复杂弹层'})
 const modalRole=narrowDialog.getByRole('combobox',{name:'对话框内角色'})
 assert.ok(await modalRole.evaluate(selectOverflow,'[role="dialog"]')<=1,'The nested role picker must stay inside the modal padding at 320 px')
 await narrowDialog.getByRole('button',{name:'取消',exact:true}).click()
 await narrowDialog.waitFor({state:'hidden'})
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
 // At 393px/DPR2, the top gutter overlaps a hidden Layer 23 when fully
 // scrolled. Use a native mouse click, not a locator that reveals the card.
 await mobile.setViewportSize({width:393,height:852})
 const gutter=await narrowBox.evaluate(async box=>{
  box.scrollIntoView({block:'center',behavior:'instant'})
  box.scrollTo({top:box.scrollHeight,behavior:'instant'})
  await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  const hidden=box.querySelector('[data-scene-card="23"] button').getBoundingClientRect()
  const x=hidden.left+3,y=box.getBoundingClientRect().top-1
  return {x,y,overCard:y>hidden.top&&y<hidden.bottom&&x<hidden.right}
 })
 assert.ok(gutter.overCard,'The gutter probe must overlap the clipped card')
 await mobile.mouse.click(gutter.x,gutter.y)
 assert.equal(await mobile.locator('footer output').innerText(),'Layer 30','Gutter clicks cannot activate hidden cards')
 await narrowStress.getByRole('button',{name:'Layer 29',exact:true}).tap()
 await mobile.locator('footer output').getByText('Layer 29',{exact:true}).waitFor()
 // Use a fresh page so a preceding PageDown/native smooth scroll cannot
 // interfere with positioning the focus-obscuration fixture.
 const keyboard=await browser.newPage({viewport:{width:1280,height:850},reducedMotion:'no-preference'})
 await keyboard.goto(origin+'/demo',{waitUntil:'domcontentloaded'})
 await keyboard.locator('#app[data-vue-ready="true"]').waitFor()
 const siteNav=keyboard.getByRole('navigation',{name:'Main navigation'})
 const docs=siteNav.getByRole('button',{name:'Docs',exact:true})
 const intro=siteNav.getByRole('link',{name:'Introduction',exact:true})
 await docs.press('Enter')
 await intro.waitFor()
 await keyboard.keyboard.press('ArrowDown')
 await intro.and(keyboard.locator(':focus')).waitFor()
 await keyboard.keyboard.press('Escape')
 await intro.waitFor({state:'hidden'})
 await docs.and(keyboard.locator(':focus')).waitFor()
 await docs.hover()
 await intro.hover()
 await keyboard.mouse.move(0,0)
 await intro.waitFor({state:'hidden'})
 const keyboardScene=keyboard.locator('[data-showcase-scene]')
 await keyboardScene.getByRole('button',{name:'密度：8',exact:true}).click()
 const keyboardPane=keyboardScene.getByRole('region',{name:'渲染压力滚动区'})
 await keyboardPane.scrollIntoViewIfNeeded()
 const standardTab=keyboard.getByRole('radiogroup',{name:'View',exact:true}).getByRole('radio',{name:'Day',exact:true})
 assert.equal(await standardTab.evaluate(tab=>getComputedStyle(tab).transitionDuration),'0s','Default GlassTabs avoids color interpolation even when motion is allowed')

 const firstLayer=keyboardScene.getByRole('button',{name:'Layer 1',exact:true})
 const secondLayer=keyboardScene.getByRole('button',{name:'Layer 2',exact:true})
 await secondLayer.evaluate(button=>button.focus({preventScroll:true}))
 const obstructed=await keyboardPane.evaluate(box=>{
  const first=box.querySelector('[data-scene-card="1"] button')
  const bar=box.querySelector('[data-stress-tabs-bar]')
  box.scrollTo({top:box.scrollTop+first.getBoundingClientRect().top-box.getBoundingClientRect().top-20,behavior:'instant'})
  return first.getBoundingClientRect().top<bar.getBoundingClientRect().bottom
 })
 assert.equal(obstructed,true,'Test setup must put the first card behind the sticky tabs')
 await keyboard.keyboard.press('Shift+Tab')
 assert.equal(await firstLayer.evaluate(button=>document.activeElement===button),true)
 await keyboard.waitForFunction(()=>{
  const bar=document.querySelector('[data-stress-tabs-bar]')
  const active=document.activeElement
  if(!active?.closest('[data-scene-card="1"]'))return false
  return active.getBoundingClientRect().top>=bar.getBoundingClientRect().bottom+2
 },null,{timeout:3000})
 await keyboard.close()
 const linked=await browser.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'})
 await linked.goto(origin+'/demo#layers',{waitUntil:'domcontentloaded'})
 await linked.locator('#app[data-vue-ready="true"]').waitFor()
 const chapterNav=linked.getByRole('navigation',{name:'演示章节',exact:true})
 const expectChapter=id=>chapterNav.locator(`a[href="#${id}"][aria-current="location"]`).waitFor({timeout:5000})
 await expectChapter('layers')
 // A sticky site header can cover the sticky chapter bar despite all four
 // links still passing a DOM visibility check. Hit-test before Playwright
 // has a chance to scroll the link back to its original position.
 for(const width of [320,1280,393]){
  await linked.setViewportSize({width,height:852})
  await linked.locator('#layers').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}))
  const hit=await chapterNav.evaluate(async nav=>{
   await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
   return [...nav.querySelectorAll('a')].filter(link=>{
    const r=link.getBoundingClientRect()
    return link.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
   }).length
  })
  assert.equal(hit,4,'All chapter links must remain tappable at '+width+' px when the page is scrolled')
 }
 await chapterNav.getByRole('link',{name:'表单和手势',exact:true}).click()
 await linked.waitForURL('**/demo#forms')
 await expectChapter('forms')
 await linked.goBack()
 await linked.waitForURL('**/demo#layers')
 await expectChapter('layers')
 await linked.goForward()
 await linked.waitForURL('**/demo#forms')
 await expectChapter('forms')
 await linked.close()
 for(const motion of ['reduce','no-preference'])await checkSlideHold(browser,motion)
 console.log('PASS: short holds, blur cancellation, and full confirmation in both motion modes')

 console.log('PASS: demo desktop + phone viewport; async, keyboard, form, select, nested modal, submenu, accordion, date reel, carousel, keyboard/wheel scrolling, 30-card scene at 320 px dark, sweep')
}finally{await browser?.close();server.kill()}
