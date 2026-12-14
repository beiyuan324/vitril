import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const windowMs=Number(process.env.GLASS_PERF_WINDOW_MS??5000)
assert(Number.isInteger(windowMs)&&windowMs>=1200&&windowMs<=15000,'Use a sample window of 1200–15000 ms.')
const url='http://127.0.0.1:4189'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4189','--strictPort'],{stdio:'inherit'})
let browser
const wait=ms=>new Promise(r=>setTimeout(r,ms))
try{
 for(let i=0;i<50;i++){try{if((await fetch(url)).ok)break}catch{}await wait(100)}
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'no-preference'})
 page.setDefaultTimeout(20000)
 const renderer=await page.evaluate(()=>{
  const gl=document.createElement('canvas').getContext('webgl2')
  if(!gl)return null
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const name=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return name
 })
 await page.addInitScript(()=>{
  window.glDraws=0
  const source=WebGL2RenderingContext.prototype,native=source.drawArrays
  source.drawArrays=function(...args){window.glDraws++;return native.apply(this,args)}
 })
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'/demo',{waitUntil:'domcontentloaded'})
 const scene=page.locator('[data-showcase-scene]')
 await scene.scrollIntoViewIfNeeded()
 await page.waitForTimeout(2000)
 async function measure(name,cards,full,moving){
  const list=scene.locator('[aria-label="渲染压力滚动区"]')
  await list.scrollIntoViewIfNeeded()
  await page.waitForTimeout(550)
  const m=await page.evaluate(({windowMs,cards,full,moving})=>new Promise((resolve,reject)=>{
   const root=document.querySelector('[data-showcase-scene]')
   const ribbon=root?.querySelector('.aurora-ribbon')
   const list=root?.querySelector('[aria-label="渲染压力滚动区"]')
   const tier=()=>root?.getAttribute('data-performance-tier')
   function checked(){
    const rect=list?.getBoundingClientRect()
    const visible=rect&&Math.min(rect.bottom,innerHeight)-Math.max(rect.top,0)>=Math.min(rect.height,innerHeight)*.35
    const playing=ribbon?.getAnimations().some(animation=>animation.playState==='running')??false
    return document.visibilityState==='visible'&&visible&&playing===moving&&root?.querySelectorAll('[data-scene-card]').length===cards
      &&(full?tier()==='full':['budgeted','lightweight'].includes(tier()))
   }
   if(!checked()) { reject(new Error('Stress scene did not become visible in the requested tier, density and motion state.')); return }
   const out=[], begin=performance.now(), draws=window.glDraws, initialTier=tier()
   let last, id
   const deadline=setTimeout(()=>{cancelAnimationFrame(id);reject(new Error('Animation frame sampling stalled.'))},windowMs+15000)
   const sample=(time)=>{
    if(last!==undefined)out.push(time-last)
    last=time
    if(time-begin<windowMs){id=requestAnimationFrame(sample);return}
    clearTimeout(deadline)
    if(!out.length||initialTier!==tier()||!checked()){
     reject(new Error('Stress scene changed or produced no frame intervals during sampling.'));return
    }
    resolve({frames:out,draws:window.glDraws-draws,tier:tier(),durationMs:Math.round(time-begin)})
   }
   id=requestAnimationFrame(sample)
  }),{windowMs,cards,full,moving})
  const sorted=m.frames.toSorted((a,b)=>a-b)
  return {name,tier:m.tier,frames:sorted.length,durationMs:m.durationMs,p95ms:+sorted[Math.ceil(sorted.length*.95)-1].toFixed(1),over33ms:sorted.filter(x=>x>33.4).length,draws:m.draws}
 }
 const data=[await measure('8 cards, moving backdrop, budgeted live rendering',8,false,true)]
 await page.getByRole('button',{name:'密度：8',exact:true}).click()
 await page.mouse.move(0,0)
 await page.waitForTimeout(2000)
 data.push(await measure('30 cards, moving backdrop, budgeted live rendering',30,false,true))
 await page.getByRole('button',{name:'流畅模式',exact:true}).click()
 await page.mouse.move(0,0)
 await page.waitForTimeout(3000)
 data.push(await measure('30 cards, moving backdrop, full glass',30,true,true))
 await page.getByRole('button',{name:'全折射',exact:true}).click()
 await page.getByRole('button',{name:'背景动画：开',exact:true}).click()
 await scene.scrollIntoViewIfNeeded()
 await page.mouse.move(0,0)
 await page.waitForTimeout(3500)
 data.push(await measure('30 cards, budgeted, static backdrop; no input',30,false,false))
 const result={browser:await browser.version(),renderer,device:'desktop/headless',viewport:'1280×800, DPR 1',data,errors}
 await writeFile('perf-demo-report.json',JSON.stringify(result,null,2)+'\n')
 console.log(JSON.stringify(result,null,2))
}finally{await browser?.close();server.kill()}
