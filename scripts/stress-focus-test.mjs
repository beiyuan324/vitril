// node scripts/stress-focus-test.mjs [320|393|1280]
// Set STRESS_REFERENCE_DIST for a pixel comparison against a second build.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {resolve} from 'node:path'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

const widths=process.argv[2]?[Number(process.argv[2])]:[320,393,1280]
const services=[]
async function serve(path){
 const server=await preview({configFile:false,logLevel:'error',build:{outDir:resolve(path)},preview:{host:'127.0.0.1',port:0}})
 services.push(server)
 return 'http://127.0.0.1:'+server.httpServer.address().port
}
const digest=b=>createHash('sha256').update(b).digest('hex').slice(0,16)
// Decode only test screenshots, on a blank page. Look for a changed
// focus ring on all edges and compare the focused frame pixel-for-pixel.
async function pixelCheck({off,on,reference,dpr}){
 const read=async data=>{
  const im=new Image()
  im.src='data:image/png;base64,'+data
  await im.decode()
  const canvas=document.createElement('canvas')
  canvas.width=im.width;canvas.height=im.height
  const ctx=canvas.getContext('2d')
  ctx.drawImage(im,0,0)
  return ctx.getImageData(0,0,im.width,im.height)
 }
 const [before,after,original]=await Promise.all([read(off),read(on),reference&&read(reference)])
 const {width:w,height:h,data}=after
 if([before,original].some(p=>p&&(p.width!==w||p.height!==h)))throw Error('Frame geometry changed')
 const edge=Array.from({length:4},()=>new Set())
 let mismatch=0
 for(let i=0;i<data.length;i+=4){
  const differs=p=>[0,1,2,3].some(k=>p.data[i+k]!==data[i+k])
  if(original&&differs(original))mismatch++
  if(!differs(before))continue
  const x=(i/4)%w,y=Math.floor(i/4/w),margin=24*dpr
  if(x>=margin&&x<w-margin){
   if(y<3*dpr)edge[0].add(x)
   if(y>=h-3*dpr)edge[2].add(x)
  }
  if(y>=margin&&y<h-margin){
   if(x>=w-3*dpr)edge[1].add(y)
   if(x<3*dpr)edge[3].add(y)
  }
 }
 const coverage=edge.map((positions,i)=>positions.size/((i%2?h:w)-48*dpr))
 return {w,h,mismatch,coverage}
}
async function capture(browser,origin,options,candidate){
 const page=await browser.newPage({...options,hasTouch:true,isMobile:options.viewport.width<600,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(7000)
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 await page.goto(origin+'/demo')
 await page.locator('#app[data-vue-ready=true]').waitFor()
 await page.evaluate(()=>document.fonts.ready.then(()=>null))
 if(await page.locator('html').getAttribute('data-theme')!==options.colorScheme)await page.locator('main>header button').first().click()
 assert.equal(await page.locator('html').getAttribute('data-theme'),options.colorScheme)
 const density=page.locator('[data-showcase-scene] button[aria-pressed]')
 const region=page.locator('.stress-scroller')
 const frame=page.locator('.stress-frame')
 const output=page.locator('main footer output')
 await density.click()
 await page.locator('[data-scene-card="30"]').waitFor({state:'attached'})
 await frame.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await page.mouse.move(0,0)
 const photo=()=>frame.screenshot({animations:'disabled',scale:'device'})
 const geometry=()=>frame.evaluate(f=>{
  const r=f.querySelector('.stress-scroller')
  return [f.offsetWidth,f.offsetHeight,f.scrollWidth,f.scrollHeight,r.clientWidth,r.clientHeight,r.scrollWidth,r.scrollHeight,document.documentElement.scrollWidth]
 })
 const tab=async()=>{
  await density.evaluate(el=>el.focus({preventScroll:true}))
  await page.keyboard.press('Tab')
  assert(await region.evaluate(el=>el.matches(':focus-visible')))
 }
 await density.evaluate(el=>el.focus({preventScroll:true}))
 const before=await geometry()
 const off=await photo()
 await tab()
 assert.deepEqual(await geometry(),before)
 assert(before.at(-1)<=options.viewport.width)
 const ring=await frame.evaluate((f,candidate)=>{
  const normal=getComputedStyle(f),s=getComputedStyle(f,candidate?'::before':null),shield=getComputedStyle(f,'::after')
  return {frame:normal.outlineStyle,style:s.outlineStyle,width:s.outlineWidth,color:s.outlineColor,
   event:s.pointerEvents,shield:shield.height,shieldEvent:shield.pointerEvents}
 },candidate)
 assert.equal(ring.style,'solid')
 assert.equal(ring.width,'2px')
 if(candidate){assert.equal(ring.frame,'none');assert.equal(ring.event,'none')}
 if(options.forcedColors==='none')assert.equal(ring.color,'rgb(50, 145, 255)')
 assert.equal(ring.shield,'7px')
 assert.notEqual(ring.shieldEvent,'none')
 const move=async key=>{
  await page.keyboard.press(key)
  await page.waitForFunction(key=>{
   const r=document.querySelector('.stress-scroller')
   return Math.abs(r.scrollTop-(key==='Home'?0:r.scrollHeight-r.clientHeight))<2
  },key)
  assert(await region.evaluate(el=>el.matches(':focus-visible')))
 }
 const start=await photo()
 await move('End')
 const end=await photo()
 // Probe the actual rim, including any clipped button directly below it.
 const target=await region.evaluate(el=>{
  const box=el.getBoundingClientRect(),y=box.top-1
  const btns=[...el.querySelectorAll('[data-scene-card] button')]
  const clipped=btns.map(b=>b.getBoundingClientRect()).find(r=>r.top<y&&r.bottom>y)
  for(let px=4;px<box.width-4;px+=2)for(let row=1;row<=7;row++){
   if(document.elementFromPoint(box.left+px,box.top-row)?.closest('[data-scene-card]'))throw Error('The top gutter leaked')
  }
  const last=btns.at(-1),b=last.getBoundingClientRect()
  if(!last.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)))throw Error('Last card blocked under focus ring')
  return {x:clipped?clipped.left+3:box.left+20,y,overlap:Boolean(clipped)}
 })
 if(options.viewport.width===393)assert(target.overlap,'Probe must overlap the clipped card')
 const prior=await output.textContent()
 await page.mouse.click(target.x,target.y)
 await page.touchscreen.tap(target.x,target.y)
 assert.equal(await output.textContent(),prior)
 await region.getByRole('button',{name:'Layer 30',exact:true}).click()
 assert.equal(await output.textContent(),'Layer 30')
 await region.getByRole('button',{name:'Layer 29',exact:true}).tap()
 assert.equal(await output.textContent(),'Layer 29')
 await tab()
 await move('Home')
 await page.keyboard.press('Tab')
 assert(await region.evaluate(el=>el.contains(document.activeElement)&&document.activeElement!==el))
 if(candidate)assert(await frame.evaluate(el=>getComputedStyle(el,'::before').content==='none'))
 await page.keyboard.press('Shift+Tab')
 assert(await region.evaluate(el=>el.matches(':focus-visible')))
 assert.deepEqual(errors,[])
 await page.close()
 return {off,start,end,ring,before}
}
let browser
try{
 const ref=process.env.STRESS_REFERENCE_DIST?await serve(process.env.STRESS_REFERENCE_DIST):null
 const candidate=await serve('dist')
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const inspect=await browser.newPage()
 for(const width of widths)for(const colorScheme of ['light','dark'])for(const forcedColors of ['none','active']){
  assert([320,393,1280].includes(width))
  const dpr=width===1280?1:2
  const opts={viewport:{width,height:width===1280?800:852},deviceScaleFactor:dpr,colorScheme,forcedColors}
  const original=ref?await capture(browser,ref,opts,false):null
  const result=await capture(browser,candidate,opts,true)
  if(original)assert.deepEqual(result.before,original.before)
  for(const position of ['start','end']){
   const encode=b=>b.toString('base64')
   const stats=await inspect.evaluate(pixelCheck,{off:encode(result.off),on:encode(result[position]),dpr,
    reference:original&&encode(original[position])})
   console.log(JSON.stringify({width,colorScheme,forcedColors,position,original:original&&digest(original[position]),candidate:digest(result[position]),stats}))
   assert.equal(stats.mismatch,0)
   assert(stats.coverage.every(n=>n>.98),'Ring must be visible on all four sides')
  }
 }
 console.log('PASS: keyboard focus, edges, mouse, touch, colors, geometry and top-rim hit testing')
}finally{
 await browser?.close()
 for(const server of services)await server.close()
}
