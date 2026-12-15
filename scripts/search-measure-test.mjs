// Production regression: the height spring should not cause the Search
// resize observer to re-read the same width and result-list geometry.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { preview } from 'vite'
import { fingerprintBuild } from './android-build-fingerprint.mjs'

const current=process.env.SEARCH_LIST_DIST||'dist',base=process.env.SEARCH_LIST_BASE
const errors=[]
function instrument(){
 const host='.liquid-search > [data-glass-host]'
 const sizes=new WeakMap()
 let count,reading=false,heightOnly=false,hidden=false
 window.resetReads=()=>{count={callbacks:0,reads:0,hostWidth:0,listHeight:0,text:0,heightReads:0,hiddenReads:0,hiddenListReads:0,steps:0}}
 window.resetReads()
 window.searchReads=()=>({...count})
 for(const [proto,name] of [[HTMLElement.prototype,'offsetWidth'],[HTMLElement.prototype,'offsetHeight'],[Element.prototype,'clientWidth']]){
  const descriptor=Object.getOwnPropertyDescriptor(proto,name)
  Object.defineProperty(proto,name,{...descriptor,get(){
   if(reading){
    count.reads++
    if(name==='offsetHeight')count.listHeight++
    else if(this.matches(host))count.hostWidth++
    else count.text++
    if(heightOnly)count.heightReads++
    if(hidden)count.hiddenReads++
    if(hidden&&name==='offsetHeight'&&this.hasAttribute('inert'))count.hiddenListReads++
   }
   return descriptor.get.call(this)
  }})
 }
 const Native=window.ResizeObserver
 window.ResizeObserver=class extends Native{
  constructor(callback){
   super((entries,observer)=>{
    if(!entries.some(e=>e.target.closest('.liquid-search')))return callback(entries,observer)
    const changed=entries.find(e=>e.target.matches(host))
    if(changed){
     const rect=changed.contentRect,prev=sizes.get(changed.target)
     heightOnly=entries.length===1&&prev?.width===rect.width&&prev?.height!==rect.height
     sizes.set(changed.target,{width:rect.width,height:rect.height})
    }
    reading=true;count.callbacks++
    hidden=!!document.querySelector('.liquid-search [inert] [role=listbox]')
    try{return callback(entries,observer)}finally{reading=heightOnly=hidden=false}
   })
  }
 }
 document.addEventListener('glass-measure',event=>{
  if(event.target.matches(host))count.steps++
 },true)
}
async function exercise(browser,outDir){
 const server=await preview({configFile:false,logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}})
 const origin='http://127.0.0.1:'+server.httpServer.address().port
 const page=await browser.newPage({viewport:{width:1180,height:900},reducedMotion:'no-preference'})
 try{
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(8500)
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.addInitScript(instrument)
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  const field=page.getByRole('combobox',{name:'联想搜索'})
  const next=page.getByRole('combobox',{name:'角色',exact:true})
  const search=page.locator('.liquid-search')
  const list=search.locator('[role=listbox]')
  const options=search.getByRole('option')
  const reset=()=>page.evaluate(()=>window.resetReads())
  const reads=()=>page.evaluate(()=>window.searchReads())
  const frames=n=>page.evaluate(async n=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(r))},n)
  const idle=async()=>{await frames(4);await reset();await frames(12);return await reads()}
  async function expanded(){
   await page.waitForFunction(()=>{
    const body=document.querySelector('.liquid-search [role=listbox]')?.parentElement
    const host=body?.closest('[data-glass-host]')
    return host?.dataset.state==='open'&&host.style.height===48+body.offsetHeight+'px'&&body.parentElement.style.height===host.style.height
   })
   await frames(2)
  }
  await field.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const empty=await idle()
  await reset()
  await field.press('Space')
  await expanded()
  assert.equal(await options.count(),8)
  const opening=await reads()
  const visible=await idle()
  await reset()
  await field.press('Escape')
  await list.waitFor({state:'detached'})
  await frames(2)
  const closing=await reads()
  assert.equal(await field.getAttribute('aria-expanded'),'false')
  await next.focus()
  await page.waitForFunction(()=>!document.querySelector('.liquid-search').getAnimations({subtree:true}).some(a=>a instanceof CSSTransition&&a.playState==='running'))
  const closed=await idle()

  const sample={outDir,hash:await fingerprintBuild(outDir),empty,opening,visible,closing,closed}
  for(const stage of [empty,opening,visible,closing,closed])assert.equal(stage.reads,stage.hostWidth+stage.listHeight+stage.text)
  console.log(JSON.stringify(sample))
  assert.equal(closed.steps,0,'A settled field must not keep driving frames')
  assert.equal(closed.reads,0,'A dismissed list must not keep measuring')
  if(outDir===current){
   assert.equal(opening.heightReads,0,'Opening re-read geometry on height-only notifications')
   assert.equal(closing.heightReads,0,'Closing re-read geometry on height-only notifications')
   assert.equal(closing.hiddenListReads,0,'Reading an unchanged inert list during exit')
  }
  assert.ok(opening.steps>1&&closing.steps>1,'Exercise both animated transitions')
  // Keep optional ABBA measurements short. The full keyboard/resize
  // regression runs once in the normal standalone test.
  if(base)return
  // Real keys: tab completion, blur and restoration of the same typed query.
  await field.press('t')
  await field.press('Tab')
  assert.equal(await field.inputValue(),'Tokyo')
  await field.press('Tab')
  await next.and(page.locator(':focus')).waitFor()
  assert.equal(await list.count(),0)
  await page.keyboard.press('Shift+Tab')
  await expanded()
  assert.equal(await field.inputValue(),'Tokyo')
  assert.equal(await options.count(),1)
  assert.match(await options.first().innerText(),/Tokyo/)
  await field.press('Escape')
  // Reverse direction before collapse completes. Navigate by type, then clear.
  await field.press('Space')
  await expanded()
  for(const name of ['人物','地点']){
   await page.keyboard.press('Tab')
   await search.getByRole('button',{name,exact:true}).and(page.locator(':focus')).waitFor()
  }
  await page.keyboard.press('Enter')
  assert.equal(await options.count(),3)
  await field.press('Escape')
  assert.equal(await options.count(),3)
  await field.press('Backspace')
  await list.waitFor({state:'detached'})
  // Resize a live list, without a remount or a new query to mask stale
  // width or height measurements. Its height is capped on shorter screens.
  await field.press('Space')
  await expanded()
  const listHeight=()=>list.evaluate(el=>el.offsetHeight)
  const tall=await listHeight()
  await page.setViewportSize({width:1180,height:360})
  await page.waitForFunction(tall=>document.querySelector('.liquid-search [role=listbox]').offsetHeight<tall,tall)
  await expanded()
  assert.ok(await listHeight()<tall)
  await page.setViewportSize({width:1180,height:900})
  await page.waitForFunction(tall=>document.querySelector('.liquid-search [role=listbox]').offsetHeight===tall,tall)
  await expanded()
  await field.press('Escape')
  // Re-open after actual width changes as well.
  for(const [width,height] of [[320,560],[1180,360],[1180,900]]){
   await page.setViewportSize({width,height})
   await field.press('Space')
   await expanded()
   assert.equal(await options.count(),8)
   await page.waitForFunction(()=>{
    const el=document.querySelector('.liquid-search > [data-glass-host]')
    const fit=Math.min(3,Math.floor((el.offsetWidth-120)/56))
    return el.querySelectorAll('[data-glass-drop]').length===(fit>1?fit:0)
   })
   await next.focus()
   assert.equal(await list.count(),0)
   await field.focus()
   assert.equal(await field.inputValue(),' ')
   await field.press('Escape')
  }
 }finally{await page.close();await server.close()}
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
try{
 for(const dir of base?[base,current,current,base]:[current])await exercise(browser,dir)
 assert.deepEqual(errors,[])
 console.log(base?'PASS: paired idle/open/close observer measurements.':'PASS: list measurements, keyboard layers, interrupted reopen, retained text and resizing.')
}finally{await browser.close()}
