// Optional WebGL2-only diagnostic. Build a separate fixture, not an optical
// switch or alternate entry point in the public app.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { build, preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const outDir='.visual/optical-focus'
const entry='scripts/fixtures/optical-focus.html'
await build({publicDir:false,logLevel:'error',build:{outDir,rollupOptions:{input:resolve(entry)}}})
const server=await preview({configFile:false,build:{outDir},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const colorScheme of ['light','dark'])for(const width of [320,768]){
  const page=await browser.newPage({viewport:{width,height:width===320?568:900},deviceScaleFactor:1,colorScheme,reducedMotion:'reduce'})
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(origin+'/'+entry)
  await page.waitForFunction(()=>document.querySelectorAll('button[data-glass-ready]').length===2)
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))})
  const buttons=page.getByRole('button')
  for(const index of [0,1]){
   await page.keyboard.press('Tab')
   const focused=buttons.nth(index)
   assert(await focused.evaluate(el=>{
    const style=getComputedStyle(el),r=el.getBoundingClientRect()
    return el.matches(':focus-visible')&&style.boxShadow!=='none'&&
     el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   }),colorScheme+' '+width+': missing optical focus ring on button '+index)
   assert(await page.getByRole('button',{name:['Continue','Play'][index],exact:true}).evaluate(el=>el.matches(':focus-visible')))
   await page.keyboard.press('Space')
  }
  // Read the actual rendered pixels beneath each label. Hide the glyphs
  // without removing the button background, focus ring or WebGL canvas.
  const shot=await page.screenshot({style:'button,button *{-webkit-text-fill-color:transparent!important}'})
  const measurements=await page.evaluate(async png=>{
   const image=new Image()
   image.src='data:image/png;base64,'+png
   await image.decode()
   const canvas=document.createElement('canvas')
   canvas.width=image.width;canvas.height=image.height
   const pixels=canvas.getContext('2d',{willReadFrequently:true})
   pixels.drawImage(image,0,0)
   const lum=rgb=>[0,1,2].reduce((sum,i)=>{
    const x=rgb[i]/255
    return sum+(x<=0.04045?x/12.92:((x+.055)/1.055)**2.4)*[.2126,.7152,.0722][i]
   },0)
   return Array.from(document.querySelectorAll('button'),button=>{
    const label=[...button.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim())
    const range=new Range()
    range.selectNodeContents(label)
    const r=range.getBoundingClientRect()
    pixels.fillStyle=getComputedStyle(button).color
    pixels.fillRect(0,0,1,1)
    const ink=lum(pixels.getImageData(0,0,1,1).data)+.05
    const bg=pixels.getImageData(Math.ceil(r.left),Math.ceil(r.top),Math.floor(r.width),Math.floor(r.height)).data
    let minimum=Infinity
    for(let i=0;i<bg.length;i+=4){
     const l=lum(bg.subarray(i,i+3))+.05
     minimum=Math.min(minimum,Math.max(ink,l)/Math.min(ink,l))
    }
    return [label.textContent.trim(),minimum]
   })
  },shot.toString('base64'))
  assert.deepEqual(measurements.map(([label])=>label),['Continue','Play'])
  for(const [label,contrast] of measurements)assert(contrast>=4.5,colorScheme+' '+width+': '+label+' '+contrast.toFixed(2)+':1')
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: optical gradient button keyboard focus and rendered label contrast, two themes at 320 and 768px')
} finally {await browser?.close();await server.close()}
