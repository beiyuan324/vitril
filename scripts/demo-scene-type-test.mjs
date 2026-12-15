// Real default-font changes, not a page transform. Pass --offline after build:demo
// to check the same scene with no network and the system font fallback.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {offlineOutput} from './offline-output.mjs'

const offline=process.argv.includes('--offline')
const server=offline?null:await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin=offline?null:'http://127.0.0.1:'+server.httpServer.address().port

// The document can fit perfectly even if a paint-contained tile cuts off its controls.
function clipped(root,pairs){
 const errors=[]
 for(const [child,container] of pairs){
  for(const el of root.querySelectorAll(child)){
   const parent=el.closest(container).getBoundingClientRect(),range=document.createRange()
   range.selectNodeContents(el)
   const bounds=[range.getBoundingClientRect(),el.getBoundingClientRect()]
   if(bounds.some(r=>!r.width||!r.height||Math.max(parent.left-r.left,parent.top-r.top,r.right-parent.right,r.bottom-parent.bottom)>1))
    errors.push(el.textContent)
  }
 }
 return errors
}
async function toolbar(page,id,size){
 const bar=page.getByRole('toolbar',{name:'Formatting'})
 const bold=bar.getByRole('button',{name:'Bold'}),undo=bar.getByRole('button',{name:'Undo'})
 await bar.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 const measure=()=>undo.evaluate(el=>{
  const r=el.getBoundingClientRect(),p=el.closest('.demo-cell').getBoundingClientRect()
  const hit=[r.left+6,(r.left+r.right)/2,r.right-6].every(x=>el.contains(document.elementFromPoint(x,(r.top+r.bottom)/2)))
  return {hit,inside:r.left>=p.left&&r.right<=p.right,font:parseFloat(getComputedStyle(el).fontSize),x:r.left,y:r.top,width:r.width}
 })
 const rest=await measure()
 assert(rest.inside&&rest.hit,id+' initial Undo offscreen')
 await bold.press('End')
 await undo.and(page.locator(':focus-visible')).waitFor()
 await undo.locator('span[aria-hidden=false]').waitFor()
 for(const forcedColors of ['active','none']){
  await page.emulateMedia({forcedColors})
  const open=await measure()
  assert(open.inside&&open.hit&&open.font>=size*.875,id+' revealed Undo offscreen')
  if(size===32)assert.deepEqual(open,rest,id+' reveal moved its pointer target')
  else assert(open.width>rest.width,id+' keep the normal single-row reveal')
  assert.deepEqual(await undo.evaluate(clipped,[['span[aria-hidden=false]','button']]),[],id+' Undo text')
 }
 await page.keyboard.press('Home')
 await bold.and(page.locator(':focus-visible')).waitFor()
 await undo.hover()
 await undo.locator('span[aria-hidden=false]').waitFor()
 await undo.click()
 await page.locator('footer output').getByText('Undo',{exact:true}).waitFor()
}
async function viewPicker(page,id){
 const view=page.locator('#core').getByRole('radiogroup',{name:'View'})
 const day=view.getByRole('radio',{name:'Day'}),month=view.getByRole('radio',{name:'Month'})
 await view.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await view.getByRole('radio',{name:'Week'}).press('End')
 await month.and(page.locator(':focus-visible[aria-checked=true]')).waitFor()
 for(const forcedColors of ['active','none']){
  await page.emulateMedia({forcedColors})
  assert.deepEqual(await view.evaluate(clipped,[['[role=radio]','.demo-cell']]),[],id+' view picker clipped')
  assert(await month.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return [r.left+4,(r.left+r.right)/2,r.right-4].every(x=>el.contains(document.elementFromPoint(x,(r.top+r.bottom)/2)))
  }),id+' Month not clickable')
 }
 await day.click()
 await month.click()
 assert.equal(await month.getAttribute('aria-checked'),'true')
}
async function validation(page,id){
 const form=page.locator('#forms form')
 const input=form.getByRole('textbox',{name:'项目标题'})
 const submit=form.getByRole('button',{name:'验证',exact:true})
 await form.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await form.getByRole('button',{name:'Clear',exact:true}).click()
 assert.equal(await input.inputValue(),'')
 const offset=()=>submit.evaluate(el=>el.getBoundingClientRect().top-el.form.getBoundingClientRect().top)
 const before=await offset()
 await submit.click()
 await input.and(page.locator(':focus[aria-invalid=true]')).waitFor()
 const hint=form.locator('span[aria-hidden=true]').filter({hasText:'项目标题不能为空'})
 await hint.waitFor()
 const error=await hint.boundingBox(),button=await submit.boundingBox()
 assert(error.x>=button.x+button.width-1||error.y+error.height<=button.y+1,id+' validation hint covers submit')
 assert.equal(await offset(),before,id+' validation moved submit')
 await input.fill('Liquid Glass')
 await hint.waitFor({state:'detached'})
}
async function scene(page,id,size){
 const list=page.getByRole('region',{name:'渲染压力滚动区'})
 await page.getByRole('button',{name:'密度：8'}).press('Enter')
 const last=list.getByRole('button',{name:'Layer 30',exact:true})
 await last.waitFor()
 await list.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await list.getByRole('radio',{name:'Week'}).press('End')
 await list.getByRole('radio',{name:'Month',checked:true}).waitFor()
 assert.equal(await list.locator('[data-scene-card]').count(),30)
 assert.equal(await list.evaluate(el=>el.scrollWidth-el.clientWidth),0,id+' horizontal overflow')
 assert.deepEqual(await list.evaluate(clipped,[['[role=radio]','[data-stress-tabs-bar]'],['[data-scene-card] p,[data-scene-card] button','[data-scene-card]']]),[],id+' clipped controls')
 const cols=await list.locator('[data-scene-card="1"]').evaluate(el=>getComputedStyle(el.parentElement).gridTemplateColumns.split(' ').length)
 assert.equal(cols,size===16?2:1,id+' card columns')
 await page.keyboard.press('Tab')
 await list.getByRole('button',{name:'Layer 1',exact:true}).and(page.locator(':focus-visible')).waitFor()
 await last.focus()
 await page.keyboard.press('Shift+Tab')
 await list.getByRole('button',{name:'Layer 29'}).and(page.locator(':focus-visible')).waitFor()
 await page.keyboard.press('Enter')
 await page.locator('footer output').getByText('Layer 29',{exact:true}).waitFor()
 await page.keyboard.press('Tab')
 await page.waitForFunction(()=>{
  const el=document.activeElement,r=el.getBoundingClientRect()
  return el.textContent==='Layer 30'&&[r.left+6,(r.left+r.right)/2,r.right-6].every(x=>el.contains(document.elementFromPoint(x,(r.top+r.bottom)/2)))
 })
 await last.click()
 await page.locator('footer output').getByText('Layer 30',{exact:true}).waitFor()
}
async function carousel(page,id,size){
 const gallery=page.getByRole('region',{name:'Glass carousel'})
 const viewport=gallery.locator('div[tabindex="0"]').first()
 await gallery.evaluate(el=>el.scrollIntoView({block:'end',behavior:'instant'}))
 await gallery.getByRole('button',{name:'Next slide'}).click()
 for(const [key,title] of [['','Mist'],['End','Night'],['Home','Spectrum']]){
  if(key)await viewport.press(key)
  await gallery.getByRole('radio',{name:title,checked:true}).waitFor()
  await page.waitForFunction(label=>{
   const text=[...document.querySelectorAll('[aria-roledescription=slide] h4')].find(h=>h.textContent===label)
   const slide=text.closest('article'),r=slide.getBoundingClientRect(),f=slide.parentElement.getBoundingClientRect()
   return r.left>=f.left-1&&r.right<=f.right+1
  },title)
  const slide=gallery.locator('article').filter({hasText:title})
  assert.deepEqual(await slide.evaluate(clipped,[['h4,p','article']]),[],id+' '+title)
  const [font,ratio]=await slide.evaluate(el=>[parseFloat(getComputedStyle(el.querySelector('h4')).fontSize),el.offsetWidth/el.parentElement.clientWidth])
  assert(font>=size*1.125&&Math.abs(ratio-(size===16 ? .64 : 1))<.02,id+' '+title+' slide geometry: '+font+'px / '+ratio)
 }
}
async function notifications(page,id,size){
 const push=page.getByRole('button',{name:'显示三条通知'})
 const pane=page.getByRole('complementary',{name:'Notifications'})
 const active=pane.locator('[data-glass-toast]:not([inert])')
 const focus=async target=>target.and(page.locator(':focus')).waitFor()
 const more=pane.getByRole('button',{name:'Show all 3 notifications'})
 const less=pane.getByRole('button',{name:'Show less'})
 const key=k=>page.keyboard.press(k)
 // Tile overflow alone cannot detect text painted underneath the +2 button.
 const readable=async(count)=>{
  await page.waitForFunction(n=>document.querySelectorAll('[data-glass-toast]:not([inert])').length===n,count)
  const result=await active.evaluateAll((tiles,s)=>{
   const errors=[]
   for(const tile of tiles){
    const copy=tile.querySelector('.liquid-toast-content>div')
    const box=copy.getBoundingClientRect(),parent=tile.getBoundingClientRect()
    if(box.width<=0||parseFloat(getComputedStyle(copy.firstElementChild).fontSize)<s)errors.push('collapsed or downsized')
    const controls=[...tile.querySelectorAll('.liquid-toast-content>button')].map(el=>el.getBoundingClientRect())
    for(const el of copy.querySelectorAll('div,button')){
     const range=document.createRange()
     range.selectNodeContents(el)
     const r=range.getBoundingClientRect()
     if(Math.max(parent.left-r.left,r.right-parent.right,parent.top-r.top,r.bottom-parent.bottom)>1||
        controls.some(c=>Math.min(r.right,c.right)-Math.max(r.left,c.left)>1&&Math.min(r.bottom,c.bottom)-Math.max(r.top,c.top)>1))
      errors.push(el.textContent)
    }
   }
   return errors
  },size)
  assert.deepEqual(result,[],id+' '+count+' visible notifications')
 }
 await push.press('Enter')
 await more.waitFor()
 await readable(1)
 assert(await more.evaluate(el=>{
  const r=el.getBoundingClientRect()
  return el.contains(document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2))
 }),id+' show-all control covered')
 await key('F6');await focus(active.first())
 await readable(3)
 await key('F6');await focus(push)
 await less.press('Enter');await focus(more)
 await key('Enter');await focus(less)
 await key('Escape');await focus(push)
 await key('F6');await focus(active.first())
 await key('Escape')
 await active.first().getByText('Upload needs attention').waitFor()
 await active.first().getByRole('button',{name:'Retry'}).click()
 await active.first().getByText('Retry complete').waitFor()
 await active.first().getByRole('button',{name:'Dismiss'}).click()
 await active.first().getByText('Background sync').waitFor()
 await active.first().getByRole('button',{name:'Dismiss'}).click()
 await pane.waitFor({state:'hidden'})
}
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const [width,size,colorScheme] of [[320,16,'light'],[320,32,'dark'],[393,32,'light']]){
  const id=[width,size,colorScheme].join('/')
  const page=await browser.newPage({colorScheme,viewport:{width,height:812},reducedMotion:'no-preference'})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:size*13/16}})
  if(offline)await page.context().setOffline(true)
  else await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(offline?pathToFileURL(offlineOutput).href:origin+'/demo',{waitUntil:offline?'domcontentloaded':'networkidle'})
  await page.locator('#stress [data-scene-card]').first().waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  assert.deepEqual(await page.evaluate(()=>[document.documentElement.dataset.theme,document.documentElement.scrollWidth,getComputedStyle(document.documentElement).fontSize]),[colorScheme,width,size+'px'])
  await page.emulateMedia({reducedMotion:'reduce'})
  await toolbar(page,id,size)
  await viewPicker(page,id)
  await validation(page,id)
  await scene(page,id,size)
  await carousel(page,id,size)
  await notifications(page,id,size)
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS:',offline?'offline':'web','toolbar, View, validation, 30 cards, carousel and notifications, enlarged type, live reduced motion, keyboard and pointer targets')
}finally{await browser?.close();await server?.close()}
