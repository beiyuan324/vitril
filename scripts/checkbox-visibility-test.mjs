// Pixel contrast of the unfocused unchecked well, plus pointer/key paths.
// Run against the production demo, optionally providing a different dist.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser

async function boundary(page,box){
 const crop=await box.evaluate(el=>{
  const r=el.getBoundingClientRect()
  return {x:Math.floor(r.left)-7,y:Math.floor(r.top)+Math.floor(r.height/2)-1,width:12,height:3}
 })
 const png=await page.screenshot({clip:crop,caret:'hide'})
 return box.evaluate(async(_,data)=>{
  const image=new Image()
  image.src='data:image/png;base64,'+data
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=image.width
  canvas.height=image.height
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  const lum=(x,y)=>[...ctx.getImageData(x,y,1,1).data].slice(0,3).reduce((sum,v,i)=>{
   const n=v/255
   return sum+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
  },.05)
  // Subpixel layout can put the stroke in either of two pixels.
  return Math.min(...[0,1,2].map(y=>{
   const outside=lum(2,y)
   return Math.max(...[7,8,9].map(x=>{
    const edge=lum(x,y)
    return Math.max(outside,edge)/Math.min(outside,edge)
   }))
  }))
 },png.toString('base64'))
}

try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 const results=[]
 for(const colorScheme of ['light','dark'])for(const width of [320,393,1280]){
  const page=await browser.newPage({viewport:{width,height:800},colorScheme,reducedMotion:'reduce',hasTouch:width===393,deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push(e.message))
  try{
   page.setDefaultTimeout(6500)
   await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
   await page.goto(origin+'/demo')
   await page.locator('#app[data-vue-ready=true]').waitFor()
   await page.evaluate(font=>{
    document.documentElement.style.fontSize=font+'px'
    return document.fonts.ready.then(()=>null)
   },width<500?32:16)
   const box=page.getByRole('checkbox',{name:'通知',exact:true})
   const mark=box.locator('svg path')
   const geometry=()=>box.evaluate(el=>[el.offsetWidth,el.offsetHeight])
   const size=await geometry()
   const focus=()=>box.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle==='solid')
   const activate=()=>width===393?box.tap():width===1280?box.click():box.press('Space')
   const id=width+' '+colorScheme
   for(const forcedColors of ['none','active']){
    await page.emulateMedia({forcedColors})
    assert.equal(await box.getAttribute('aria-checked'),'true',id+' initial checked')
    assert.equal(await mark.count(),1,id+' needs a shape, not just color')
    await box.press('Shift+Tab')
    await page.keyboard.press('Tab')
    assert(await focus(),id+' checked focus')
    await activate()
    assert.equal(await box.getAttribute('aria-checked'),'false',id+' unchecked')
    assert.equal(await mark.count(),0,id+' unchecked has no selected mark')
    assert.deepEqual(await geometry(),size,id+' dimensions stayed constant')
    await box.press('Tab')
    assert.equal(await box.evaluate(el=>el===document.activeElement),false,id+' moved focus')
    await box.scrollIntoViewIfNeeded()
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const ratio=await boundary(page,box)
    assert(ratio>=3,id+' '+forcedColors+' unchecked boundary ratio '+ratio.toFixed(2)+':1')
    results.push(id+' '+forcedColors+' '+ratio.toFixed(2)+':1')
    await page.keyboard.press('Shift+Tab')
    assert(await focus(),id+' unchecked focus')
    await activate()
    assert.equal(await box.getAttribute('aria-checked'),'true',id+' rechecked')
    assert.equal(await mark.count(),1)
   }
  }finally{await page.close()}
 }
 assert.deepEqual(errors,[])
 console.log('PASS: unchecked checkbox boundary and focus: '+results.join(', '))
}finally{await browser?.close();await server.close()}
