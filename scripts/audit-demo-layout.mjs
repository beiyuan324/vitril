import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const origin='http://127.0.0.1:4213'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4213','--strictPort'],{stdio:'inherit'})
const output='.visual/demo-layout'
const viewports=[{width:320,height:748},{width:393,height:852},{width:768,height:900},{width:1280,height:800}]
const sections=['core','forms','layers','stress']
let browser
try{
 let ready=false
 for(let i=0;i<70;i++){try{if((await fetch(origin)).ok){ready=true;break}}catch{}await wait(100)}
 assert(ready,'Local preview failed to start.')
 await mkdir(output,{recursive:true})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const results=[]
 for(const viewport of viewports)for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport,colorScheme:theme,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  try{
   await page.goto(origin+'/demo')
   await page.getByRole('heading',{name:'液态玻璃实验台'}).waitFor()
   if(await page.locator('html').getAttribute('data-theme')!==theme){
    await page.getByRole('button',{name:theme==='dark'?'切换深色':'切换浅色',exact:true}).click()
   }
   await page.waitForFunction(t=>document.documentElement.dataset.theme===t && getComputedStyle(document.documentElement).colorScheme===t,theme)
   await page.evaluate(()=>document.fonts.ready.then(()=>null))
   await page.getByRole('button',{name:'密度：8',exact:true}).click()
   await page.mouse.move(0,0)
   const measured=[]
   for(const id of sections){
    const node=page.locator('#'+id)
    await node.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}))
    // Let content-visibility resume offscreen sections before measuring.
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const geometry=await node.evaluate(el=>{
     const html=document.documentElement
     const section=el.getBoundingClientRect()
     // Normalize modern CSS color syntax to sRGB and composite the actual
     // flat backgrounds behind unselected tabs and the tinted sample.
     const canvas=document.createElement('canvas')
     canvas.width=canvas.height=1
     const pixels=canvas.getContext('2d',{willReadFrequently:true})
     function rgba(color){
      pixels.clearRect(0,0,1,1)
      pixels.fillStyle=color
      pixels.fillRect(0,0,1,1)
      return [...pixels.getImageData(0,0,1,1).data]
     }
     const luminance=rgb=>rgb.slice(0,3).map(c=>{
      const x=c/255
      return x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4
     }).reduce((sum,c,i)=>sum+c*[0.2126,0.7152,0.0722][i],0)
     const contrast=label=>{
      const layers=[]
      for(let current=label;current;current=current.parentElement){
       layers.push(rgba(getComputedStyle(current).backgroundColor))
      }
      const over=(below,[r,g,b,a])=>below.map((c,i)=>c*(1-a/255)+[r,g,b][i]*(a/255))
      const background=layers.reverse().reduce(over,[255,255,255])
      const foreground=over(background,rgba(getComputedStyle(label).color))
      const l1=luminance(foreground),l2=luminance(background)
      return {label:label.textContent.trim(),ratio:(Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)}
     }
     const tabs=[...el.querySelectorAll('button[role="radio"][aria-checked="false"]:not(:disabled)')]
      .filter(button=>button.closest('[role="radiogroup"][aria-label="View"],[role="radiogroup"][aria-label="Scene range"]')).map(contrast)
     const tint=[...el.querySelectorAll('.demo-cell > [data-glass-host] > p')].map(contrast)
     const headings=[...el.querySelectorAll('[aria-roledescription="slide"] > :is(h3,h4)')]
      .map(heading=>({text:heading.textContent,width:heading.clientWidth,overflow:heading.scrollWidth-heading.clientWidth}))
     const pane=el.querySelector('[aria-label="渲染压力滚动区"]')
     const suspects=el.scrollWidth>el.clientWidth+1?[...el.querySelectorAll('*')].flatMap(child=>{
      const rect=child.getBoundingClientRect()
      if(rect.width<=0||rect.right<=section.right+1||getComputedStyle(child).visibility==='hidden')return []
      for(let parent=child.parentElement;parent&&parent!==el;parent=parent.parentElement){
       const bounds=parent.getBoundingClientRect()
       if(bounds.right<=section.right+1 && /^(auto|scroll|hidden|clip)$/.test(getComputedStyle(parent).overflowX))return []
      }
      return [{tag:child.tagName,slot:child.getAttribute('data-slot'),label:child.getAttribute('aria-label'),
       class:String(child.getAttribute('class')??'').slice(0,120),overflow:Math.round(rect.right-section.right)}]
     }).sort((a,b)=>b.overflow-a.overflow).slice(0,10):undefined
     return {suspects,tabs,tint,headings,pageOverflow:Math.max(0,html.scrollWidth-html.clientWidth),
      sectionOverflow:Math.max(0,el.scrollWidth-el.clientWidth),width:Math.round(section.width),
      scrollOverflow:pane?Math.max(0,pane.scrollWidth-pane.clientWidth):0,
      cards:el.querySelectorAll('[data-scene-card]').length}
    })
    measured.push({id,...geometry})
    if(process.env.GLASS_STYLE_SCREENSHOTS==='1'){
     await page.screenshot({path:output+'/'+viewport.width+'-'+theme+'-'+id+'.png',animations:'disabled'})
    }
   }
   results.push({viewport,theme,sections:measured,errors})
  }finally{await page.close()}
 }
 await writeFile(output+'/layout-report.json',JSON.stringify(results,null,2)+'\n')
 const failures=results.flatMap(r=>[
  ...r.errors.map(error=>({width:r.viewport.width,theme:r.theme,error})),
  ...r.sections.filter(s=>s.width<=0||s.pageOverflow>1||s.sectionOverflow>1||s.scrollOverflow>1||
    ((s.id==='core'||s.id==='stress')&&(s.tabs.length!==2||s.tabs.some(tab=>tab.ratio<4.5)))||
    (s.id==='core'&&(s.tint.length!==1||s.tint[0].ratio<4.5))||
    (s.id==='layers'&&(s.headings.length!==3||s.headings.some(h=>!h.width||h.overflow>1)))||
    (s.id==='stress'&&s.cards!==30))
   .map(s=>({width:r.viewport.width,theme:r.theme,...s})),
 ])
 assert.deepEqual(failures,[],'Unexpected layout overflow, unreadable tab or card, missing stress cards, or page error.')
 console.log('PASS: 4 widths and both themes, including tab and card contrast, carousel titles and 30-card scrolling.')
}finally{await browser?.close();server.kill()}
