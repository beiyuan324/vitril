// Production Demo, real keys/IME/taps, deterministic request completion.
// Timer and rank counters are diagnostic only. There is no cadence threshold.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'
import {fingerprintBuild} from './android-build-fingerprint.mjs'

const touch=process.argv.includes('--touch'),diagnostic=process.argv.includes('--observe')
const dist=process.env.DEMO_ASYNC_DIST??'dist'
const viewport=touch?{width:393,height:852}:{width:1280,height:850}
const server=await preview({configFile:false,logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
const sha=await fingerprintBuild(dist)
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 const page=await browser.newPage({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1,reducedMotion:touch?'reduce':'no-preference'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(5500)
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 await page.goto(origin+'/demo')
 await page.locator('#app[data-vue-ready=true]').waitFor()
 await page.evaluate(()=>document.fonts.ready.then(()=>null))
 const button=name=>page.getByRole('button',{name,exact:true})
 const focus=target=>target.and(page.locator(':focus')).waitFor()
 const act=target=>touch?target.tap():target.press('Enter')
 const key=k=>page.keyboard.press(k)
 const out=page.locator('footer output')
 const density=async()=>{
  await act(button('密度：8'))
  await page.locator('[data-scene-card="30"]').waitFor({state:'attached'})
 }
 await density()
 const motion=page.locator('main > header button[aria-pressed]').first()
 const before=await motion.getAttribute('aria-pressed')
 for(let i=0;i<8;i++){
  await act(motion)
  assert.equal(await motion.getAttribute('aria-pressed'),i%2?before:String(before!=='true'))
 }
 const now=Date.now()
 await page.clock.install({time:new Date(now)})
 await page.clock.pauseAt(new Date(now+1000))
 await page.evaluate(()=>{
  const schedule=window.setTimeout,cancel=window.clearTimeout,native=String.prototype.normalize
  const pending=new Set()
  const result={started:0,cancelled:0,fired:0,peak:0,local:0,remote:0}
  const names=new Set(['Ada Lovelace','Grace Hopper','Tokyo','Taipei','London','Atlas','Glacier','Studio'])
  String.prototype.normalize=function(...args){
   const label=String(this)
   if(label==='Aurora · async result')result.remote++
   if(names.has(label))result.local++
   return native.apply(this,args)
  }
  window.setTimeout=function(fn,ms,...args){
   if(ms!==250)return schedule.call(this,fn,ms,...args)
   const id=schedule.call(this,function(...values){
    pending.delete(id);result.fired++
    return fn.apply(this,values)
   },ms,...args)
   pending.add(id);result.started++;result.peak=Math.max(result.peak,pending.size)
   return id
  }
  window.clearTimeout=function(id){
   if(pending.delete(id))result.cancelled++
   return cancel.call(this,id)
  }
  window.asyncWork=()=>({...result,pending:pending.size})
 })
 const state=()=>page.evaluate(()=>window.asyncWork())
 const clock=ms=>page.clock.runFor(ms)
 const search=page.getByRole('combobox',{name:'联想搜索'})
 const widget=page.locator('.liquid-search')
 const aurora=widget.getByRole('option',{name:/Aurora/})
 const option=widget.getByRole('option',{name:/Grace Hopper/})
 const activeName=()=>search.evaluate(el=>document.getElementById(el.getAttribute('aria-activedescendant'))?.querySelector('.truncate')?.textContent)
 const role=page.getByRole('combobox',{name:'角色',exact:true})
 const publish=page.locator('#core').getByRole('button',{name:/^Publish/})
 const start=async()=>{
  await act(button('Save'))
  await act(publish)
  assert.equal(await publish.getAttribute('aria-busy'),'true')
  await search.focus()
 }
 const pressOff=async(side)=>{
  if(touch){
   await button('验证').tap()
   assert.equal(await search.evaluate(el=>el===document.activeElement),false)
  }else{
   await key(side==='next'?'Tab':'Shift+Tab')
   await focus(side==='next'?role:button('验证'))
  }
  assert.equal(await search.getAttribute('aria-expanded'),'false')
  assert.equal(await widget.getByRole('listbox').count(),0)
 }
 const reenter=async(side)=>{
  if(touch)await search.tap()
  else await key(side==='next'?'Shift+Tab':'Tab')
  await focus(search)
 }

 await start()
 const samples={}
 // 1, 2 and 3 characters through trusted keyboard input; only the
 // latest wait completes while its list is closed. Opening must not refetch.
 const startState=await state()
 for(const letter of ['a','z','r']){
  await key(letter)
  await clock(16)
 }
 assert.equal(await search.inputValue(),'azr')
 assert.equal(await search.getAttribute('aria-busy'),'true')
 assert.equal((await state()).started-startState.started,3)
 assert.equal((await state()).cancelled-startState.cancelled,2)
 await pressOff('next')
 assert.equal(await search.inputValue(),'azr')
 const beforeResponse=await state()
 assert.equal(beforeResponse.pending,1)
 await clock(400)
 const hidden=await state()
 assert.equal(hidden.pending,0)
 assert.equal(hidden.fired-beforeResponse.fired,1)
 assert.equal(await search.getAttribute('aria-busy'),'false')
 assert.equal(await aurora.count(),0)
 assert.equal(await button('Saved').count(),1,'The concurrent Save action must finish')
 await reenter('next')
 if(!touch)await clock(120)
 await aurora.waitFor()
 assert.equal(await activeName(),'Aurora · async result')
 assert.equal((await state()).started,hidden.started)
 assert.equal(await search.getAttribute('aria-busy'),'false')
 const resumed=await state()
 samples.hidden={local:hidden.local-beforeResponse.local,remote:hidden.remote-beforeResponse.remote,
  refocusLocal:resumed.local-hidden.local,refocusRemote:resumed.remote-hidden.remote}
 console.log('closed vs refocused',JSON.stringify(samples.hidden))
 if(touch)await aurora.tap()
 else await key('Enter')
 await out.filter({hasText:'Aurora · async result'}).waitFor()
 assert.equal(await search.inputValue(),'')

 // One quick leave-and-return uses the same request and preserves the
 // previously highlighted result as a remote match arrives above it.
 await search.focus()
 await key('a')
 await key('ArrowDown')
 await key('ArrowDown')
 await option.and(widget.locator('[aria-selected=true]')).waitFor()
 const inFlight=await state()
 await pressOff('previous')
 await clock(32)
 await reenter('previous')
 assert.equal((await state()).started,inFlight.started)
 assert.equal(await search.getAttribute('aria-busy'),'true')
 await clock(260)
 await aurora.waitFor()
 await option.and(widget.locator('[aria-selected=true]')).waitFor()
 assert.equal(await activeName(),'Grace Hopper')
 assert.equal((await state()).pending,0)
 assert.equal((await state()).started,inFlight.started)
 assert.equal(await publish.getAttribute('data-state'),'success','The concurrent Publish action must finish')
 await key('Escape')
 assert.equal(await search.inputValue(),'')

 // An unfinished IME composition is not a text request; commit exactly
 // once, then leave by following the real RouterLink.
 const cdp=await page.context().newCDPSession(page)
 const beforeIME=await state()
 await cdp.send('Input.imeSetComposition',{text:'a',selectionStart:1,selectionEnd:1})
 assert.equal((await state()).started,beforeIME.started)
 await cdp.send('Input.insertText',{text:'a'})
 await page.evaluate(()=>Promise.resolve())
 const composed=await state()
 assert.equal(composed.started,beforeIME.started+1)
 assert.equal(composed.pending,1)
 await act(page.locator('footer a[href="/sponsors"]'))
 await page.waitForURL(origin+'/sponsors')
 await search.waitFor({state:'detached'})
 const exited=await state()
 await clock(850)
 const late=await state()
 assert.equal(exited.pending,0)
 assert.equal(exited.cancelled,composed.cancelled+1)
 assert.deepEqual(late,exited)
 await page.goBack()
 await page.waitForURL(origin+'/demo')
 await search.waitFor({state:'attached'})
 await clock(34)
 await density()
 await search.focus()
 await key('a')
 await clock(260)
 await aurora.waitFor()
 assert.equal((await state()).started,exited.started+1)
 assert.deepEqual(errors,[])
 assert.equal(await fingerprintBuild(dist),sha)
 console.log(JSON.stringify({sha,touch,samples,beforeResponse,hidden,resumed,exited,late,remounted:await state()}))
 if(!diagnostic){
  assert.equal(samples.hidden.local,0,'Do not rank cached results behind a closed list')
  assert.equal(samples.hidden.remote,0,'Do not normalize a hidden remote answer')
  assert.equal(samples.hidden.refocusLocal,0,'Reuse the local scores after refocus')
  assert.equal(samples.hidden.refocusRemote,1,'Rank the single cached remote answer only at refocus')
 }
 console.log('PASS: 30 cards, real typing, closed answers cached, focus return, concurrent save/publish, IME and route disposal')
}finally{await browser?.close();await server.close()}
