import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const duringExit of [true,false]){
  const page=await browser.newPage({viewport:{width:568,height:240},isMobile:true,hasTouch:true,colorScheme:'dark',reducedMotion:'reduce'})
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

   const more=pane.getByRole('button',{name:'Show all 6 notifications'})
   const center=()=>more.evaluate(el=>{
    const r=el.getBoundingClientRect()
    const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2)
    if(!el.contains(document.elementFromPoint(x,y)))throw Error('The live button must accept input')
    return {x,y}
   })
   await more.evaluate(el=>{
    window.hits=[]
    for(const type of ['pointerdown','pointerup','click'])el.addEventListener(type,()=>window.hits.push(type))
   })
   const start=await center()
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[start]})
   if(duringExit)await page.evaluate(()=>{
    for(const el of document.querySelectorAll('.liquid-toast-leave-active')){
     for(const animation of el.getAnimations())animation.finish()
    }
   })
   await old.waitFor({state:'detached'})
   const end=await center()
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   assert.ok(Math.hypot(start.x-end.x,start.y-end.y)<=1,'Show all moved under the finger: '+JSON.stringify({start,end}))
   await pane.getByRole('button',{name:'Show less'}).waitFor()
   assert.deepEqual(await page.evaluate(()=>window.hits),['pointerdown','pointerup','click'])
   assert.equal(await live.count(),6)
   assert.deepEqual(errors,[])
   console.log('PASS: six notifications, touch '+(duringExit?'during':'after')+' compact retirement',start,end)
  }finally{await page.close()}
 }
}finally{await browser?.close();await server.close()}
