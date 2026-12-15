import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {checkComponentPage} from './component-test-page.mjs'

const center=target=>target.evaluate(el=>{
 const r=el.getBoundingClientRect()
 const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2)
 if(!el.contains(document.elementFromPoint(x,y)))throw Error('The live button must accept input')
 return {x,y}
})

// Show less leaves a fading, inert heading. Press Dismiss while it still
// exists, then release at the same coordinates after the heading is gone.
async function dismissAcrossCollapse(page,pane,cdp,label){
 const live=pane.locator('[data-glass-toast]:not([inert])')
 const [last,next]=await live.evaluateAll(tiles=>tiles.map(tile=>tile.dataset.glassToast))
 await page.waitForFunction(()=>!document.querySelector('.liquid-toast-enter-active,.liquid-toast-move'))
 await pane.getByRole('button',{name:'Show less'}).tap()
 const close=live.getByRole('button',{name:'Dismiss',exact:true})
 await close.evaluate(el=>{
  window.hits=[]
  for(const type of ['pointerdown','pointerup','click'])el.addEventListener(type,()=>{
   if(type==='pointerdown'&&!el.closest('aside').querySelector('.liquid-toast-head[inert]'))window.hits.push('late')
   window.hits.push(type)
  })
 })
 const down=await center(close)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[down]})
 await pane.locator('.liquid-toast-head').waitFor({state:'detached'})
 const up=await center(close)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 assert.ok(Math.hypot(down.x-up.x,down.y-up.y)<=1,label+' Dismiss moved under the finger: '+JSON.stringify({down,up}))
 await pane.getByRole('button',{name:'Show all 5 notifications'}).waitFor()
 assert.deepEqual(await page.evaluate(()=>window.hits),['pointerdown','pointerup','click'])
 assert.equal(await pane.getAttribute('data-listed'),null)
 assert.equal(await live.getAttribute('data-glass-toast'),next)
 await pane.locator('[data-glass-toast="'+last+'"]').waitFor({state:'detached'})
 console.log('PASS: Dismiss across heading retirement keeps five notifications collapsed',label,down,up)
}

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const [duringExit,reducedMotion] of [[true,'reduce'],[false,'reduce'],[false,'no-preference']]){
  const page=await browser.newPage({viewport:{width:568,height:240},isMobile:true,hasTouch:true,colorScheme:'dark',reducedMotion})
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
   await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
   await page.goto(origin+'/demo')
   await page.locator('#app[data-vue-ready=true]').waitFor()
   await page.evaluate(()=>document.fonts.ready.then(()=>null))
   const cdp=await page.context().newCDPSession(page)
   const push=page.getByRole('button',{name:'显示三条通知'})
   const pane=page.getByRole('complementary',{name:'Notifications'})
   const live=pane.locator('[data-glass-toast]:not([inert])')
   // Stretch only the outgoing animation, then finish it between real touch
   // events. Otherwise a fast transition can end before the driver presses.
   if(duringExit)await page.addStyleTag({content:'.liquid-toast-leave-active{animation-duration:3s!important}'})
   await push.press('Enter')
   await pane.getByRole('button',{name:'Show all 3 notifications'}).waitFor()
   await push.and(page.locator(':focus')).waitFor()
   const previous=await live.getAttribute('data-glass-toast')
   const old=pane.locator('[data-glass-toast="'+previous+'"]')
   await push.press('Enter')
   if(duringExit)await old.and(page.locator('[inert].liquid-toast-leave-to')).waitFor({state:'attached'})
   else await old.waitFor({state:'detached'})

   if(reducedMotion==='no-preference')await pane.locator('.liquid-toast-enter-active').first().waitFor({state:'detached'})
   const more=pane.getByRole('button',{name:'Show all 6 notifications'})
   await more.evaluate(el=>{
    window.hits=[]
    for(const type of ['pointerdown','pointerup','click'])el.addEventListener(type,()=>window.hits.push(type))
   })
   const start=await center(more)
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]})
   if(duringExit)await page.evaluate(()=>{
    for(const el of document.querySelectorAll('.liquid-toast-leave-active')){
     for(const animation of el.getAnimations())animation.finish()
    }
   })
   await old.waitFor({state:'detached'})
   const end=await center(more)
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   assert.ok(Math.hypot(start.x-end.x,start.y-end.y)<=1,'Show all moved under the finger: '+JSON.stringify({start,end}))
   await pane.getByRole('button',{name:'Show less'}).waitFor()
   assert.deepEqual(await page.evaluate(()=>window.hits),['pointerdown','pointerup','click'])
   assert.equal(await live.count(),6)
   if(!duringExit)await dismissAcrossCollapse(page,pane,cdp,'top '+reducedMotion)
   assert.deepEqual(errors,[])
   console.log('PASS: six notifications, touch '+(duringExit?'during':'after')+' compact retirement',start,end)
  }finally{await page.close()}
 }
}finally{await browser?.close();await server.close()}

await checkComponentPage('scripts/fixtures/toast-compact-bottom.mjs',async page=>{
 const pane=page.getByRole('complementary',{name:'Notifications'})
 const cdp=await page.context().newCDPSession(page)
 await pane.getByRole('button',{name:'Show all 6 notifications'}).tap()
 await pane.getByRole('button',{name:'Show less'}).waitFor()
 await dismissAcrossCollapse(page,pane,cdp,'bottom forced-colors')
},{viewport:{width:320,height:820},hasTouch:true,forcedColors:'active',colorScheme:'dark',reducedMotion:'no-preference'})
