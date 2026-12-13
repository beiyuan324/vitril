import { chromium } from 'playwright'
import bundledChromium from '@sparticuz/chromium'
import { spawn } from 'node:child_process'
import { writeFile,readFile,stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
const originalFolder=fileURLToPath(new URL('../../liquid-glass-react',import.meta.url))
const originalURL='http://127.0.0.1:4187', vueURL='http://127.0.0.1:4186'
const vue=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4186','--strictPort'],{stdio:'inherit'})
const original=process.env.COMPARE_ORIGINAL==='1' ? spawn(process.execPath,['scripts/serve-reference.mjs', originalFolder+'/.output/public'],{stdio:'inherit'}) : null
let browser
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function waitServer(url){
 for(let attempt=0;attempt<100;attempt++){
  try{if((await fetch(url)).ok)return}catch{}
  await wait(250)
 }
 throw Error('Unavailable server '+url)
}
const round=n=>Math.round(n*10)/10
const pct=(values,t)=>{const n=values.toSorted((a,b)=>a-b);return n[Math.max(0,Math.ceil(n.length*t)-1)]??0}
try{
 await waitServer(vueURL)
 if(original)await waitServer(originalURL)
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundledChromium.executablePath(),args:bundledChromium.args})
 const variants=[['Vue',vueURL,resolve('dist')],...(original?[['React (production)',originalURL,resolve(originalFolder,'.output/public')]]:[])]
 async function entrySize(root){
  const l=await readFile(resolve(root,'index.html'),'utf8')
  const entry=[...new Set(Array.from(l.matchAll(/(?:src|href)="([^"]+\.(?:m?js|css))"/g),m=>m[1]).filter(x=>!x.includes('://')))]
  const files=await Promise.all(entry.map(x=>readFile(resolve(root,x.replace(/^\//,''))).catch(()=>null)))
  return {htmlRawBytes:Buffer.byteLength(l), entryCssJsGzipBytes:files.filter(Boolean).reduce((n,code)=>n+gzipSync(code).length,0), scope:'Direct HTML references only; runtime-loaded chunks excluded'}
 }
 const reports=[]
 for(const [app,url,root] of variants){
  const entry=await entrySize(root)
  for(const profile of [{name:'desktop',w:1280,h:800,dpr:1},{name:'phone viewport',w:390,h:844,dpr:2}]){
   const load=[]
   for(let i=0;i<3;i++){
    const ctx=await browser.newContext({viewport:{width:profile.w,height:profile.h},deviceScaleFactor:profile.dpr})
    const page=await ctx.newPage()
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:25000})
    await page.locator('h1').first().waitFor({timeout:15000})
    const timing=await page.evaluate(async()=>{
      for(let i=0;i<50&&!performance.getEntriesByName('first-contentful-paint').length;i++)await new Promise(r=>setTimeout(r,25))
      return {paint:performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null,
        cssJs:performance.getEntriesByType('resource').filter(x=>/\.(?:m?js|css)(?:[?#]|$)/.test(x.name)).reduce((n,x)=>n+(x.encodedBodySize||x.transferSize||0),0)}
    })
    load.push(timing);await ctx.close()
   }
   const ctx=await browser.newContext({viewport:{width:profile.w,height:profile.h},deviceScaleFactor:profile.dpr})
   await ctx.addInitScript(()=>{
    const totals={draws:0,contexts:0};window.__glassPerf=totals
    for(const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
      const p=WebGL2RenderingContext.prototype, fn=p[key]
      p[key]=function(...args){totals.draws++;return fn.apply(this,args)}
    }
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){const result=get.call(this,type,...args);if(type==='webgl2'&&result)totals.contexts++;return result}
   })
   const page=await ctx.newPage()
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.goto(url+'/docs/slide-to-confirm',{waitUntil:'domcontentloaded',timeout:25000})
   const slider=page.getByRole('slider').first()
   await slider.waitFor()
   await slider.scrollIntoViewIfNeeded()
   const box=await slider.boundingBox()
   await page.waitForTimeout(2300)
   const x=box.x+Math.min(28,box.height*.45), y=box.y+box.height/2
   await page.mouse.move(x,y)
   const trace=page.evaluate(async()=>{
    const frames=[], start=performance.now()
    let old
    return await new Promise(resolve=>{
     function sample(now){if(old!==undefined)frames.push(now-old);old=now;if(now-start<1000)requestAnimationFrame(sample);else resolve(frames)}
     requestAnimationFrame(sample)
    })
   })
   await page.mouse.down()
   for(let i=1;i<=22;i++){await page.mouse.move(x+(box.width-50)*.68*i/22,y);await wait(16)}
   await page.mouse.up()
   const frames=await trace
   await page.mouse.move(1,1)
   await page.goto(url+'/docs/button',{waitUntil:'domcontentloaded',timeout:25000})
   await page.waitForTimeout(2000)
   const before=await page.evaluate(()=>({...window.__glassPerf}))
   await page.waitForTimeout(600)
   const after=await page.evaluate(()=>({...window.__glassPerf}))
   reports.push({app,profile:profile.name,webgl2Contexts:after.contexts,homePaintMs:load.map(x=>x.paint===null?null:round(x.paint)),
     entry,drag:{samples:frames.length,medianMs:round(pct(frames,.5)),p95Ms:round(pct(frames,.95)),over33ms:frames.filter(t=>t>33.4).length},idleWebglDrawsPer600ms:after.draws-before.draws,errors})
   await ctx.close()
  }
 }
 const report={browser:await browser.version(),renderer:'SwiftShader, cloud headless Chromium; not mobile hardware',reports}
 await writeFile('perf-report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{await browser?.close();vue.kill();original?.kill()}
