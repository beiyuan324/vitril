// Run after a production build. Use real Tab/Space and the original 5s interval.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {preview} from 'vite'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'
import {fingerprintBuild} from './android-build-fingerprint.mjs'
const dist=resolve(process.env.CAROUSEL_DIST??'dist')
const sha=await fingerprintBuild(dist)
const server=await preview({configFile:false,logLevel:'error',build:{outDir:dist},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args})
 for(const width of [1280,393]){
  const ctx=await browser.newContext({viewport:{width,height:852},deviceScaleFactor:width===393?2:1,hasTouch:width===393,isMobile:width===393,reducedMotion:'no-preference'})
  try{
   await ctx.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
   const p=await ctx.newPage();p.setDefaultTimeout(10000)
   const errors=[],docs=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.on('request',r=>{if(r.isNavigationRequest())docs.push(r.url())})
   await p.addInitScript(()=>{
    const active=new Set(),native=[]
    let fires=0,peak=0
    const start=window.setInterval,stop=window.clearInterval
    window.setInterval=function(fn,ms,...args){
     if(ms!==5000)return start.call(this,fn,ms,...args)
     const id=start.call(this,(...args)=>{fires++;fn(...args)},ms,...args)
     active.add(id);peak=Math.max(peak,active.size);return id
    }
    window.clearInterval=function(id){active.delete(id);return stop.call(this,id)}
    document.addEventListener('keydown',event=>{if(event.isTrusted)native.push(event.key)},{capture:true})
    window.rotationProbe=()=>({active:active.size,fires,peak,native:[...native],
     focusedVisible:document.activeElement?.matches(':focus-visible'),
     choice:document.querySelector('[aria-roledescription=carousel] [role=radio][aria-checked=true]')?.getAttribute('aria-label')})
   })
   const data=()=>p.evaluate(()=>rotationProbe())
   const count=async n=>p.waitForFunction(n=>rotationProbe().active===n,n,{timeout:3500})
   const choose=async label=>p.waitForFunction(name=>rotationProbe().choice===name,label,{timeout:3500})
   await p.goto(origin+'/demo')
   await p.waitForSelector('#app[data-vue-ready=true]')
   const carousel=p.locator('[aria-roledescription=carousel]')
   const viewport=carousel.locator(':scope > [tabindex="0"]')
   const prior=p.getByRole('button',{name:'显示三条通知',exact:true})
   const start=carousel.getByRole('button',{name:'Start slide rotation'})
   const pause=carousel.getByRole('button',{name:'Pause slide rotation'})
   await carousel.scrollIntoViewIfNeeded()
   if(width===393)await start.tap()
   else await start.click()
   await p.mouse.move(0,0)
   await count(1)
   if(width!==393){
    await viewport.hover()
    await count(0)
    await p.mouse.move(0,0)
    await count(1)
   }
   const before=await data()
   await prior.focus()
   await p.keyboard.press('Tab')
   assert(await viewport.evaluate(e=>e===document.activeElement&&e.matches(':focus-visible')))
   await p.waitForTimeout(5250)
   const focused=await data()
   assert.equal(focused.active,0,'Keyboard focus must stop the rotation timer')
   assert.equal(focused.fires,before.fires,'A keyboard user must not lose the current slide')
   assert.equal(focused.choice,before.choice)
   await p.keyboard.press('ArrowRight')
   await choose('Mist')
   await p.keyboard.press('Shift+Tab')
   assert(await prior.evaluate(e=>e===document.activeElement))
   await start.waitFor()
   await count(0)
   await start.press('Space')
   await pause.waitFor()
   await count(1)
   const restart=await data()
   await p.waitForFunction(n=>rotationProbe().fires>n,restart.fires,{timeout:7500})
   await p.keyboard.press('Shift+Tab')
   assert(await carousel.getByRole('button',{name:'Next slide'}).evaluate(e=>e===document.activeElement))
   await count(0)
   await p.locator('footer a[href="/sponsors"]').click()
   await p.waitForURL(origin+'/sponsors')
   await carousel.waitFor({state:'detached'})
   const departed=await data()
   assert.equal(departed.active,0)
   assert.equal(departed.peak,1)
   assert(departed.native.includes('Tab'))
   assert.equal(docs.length,1)
   assert.deepEqual(errors,[])
   console.log(JSON.stringify({sha,browser:browser.version(),width,before,focused,departed}))
  }finally{await ctx.close()}
 }
 assert.equal(await fingerprintBuild(dist),sha)
 console.log('PASS: native keyboard focus stops rotation; explicit Space restarts, hover and route cleanup are preserved.')
}finally{await browser?.close();await server.close()}
