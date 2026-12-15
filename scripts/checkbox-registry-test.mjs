// No site tokens: render only /r/checkbox.json, Vue and plain Tailwind CSS 4.
// Optional second path compares actual site pixels across the change.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { build, preview } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwind from '@tailwindcss/vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const [outDir='dist',baseline]=process.argv.slice(2)
const registry=JSON.parse(await readFile(resolve(outDir,'r/checkbox.json'),'utf8'))
await mkdir('.visual',{recursive:true})
const root=await mkdtemp(resolve('.visual/checkbox-registry-'))
for(const item of registry.files){
 assert.match(item.target,/^~\/src\/components\/liquid-glass\/(?:[\w-]+\/)*[\w-]+\.(?:ts|vue)$/)
 const file=resolve(root,item.target.slice(2))
 await mkdir(dirname(file),{recursive:true})
 await writeFile(file,item.content)
}
const entry=resolve(root,'src/index.js')
await writeFile(entry,`import { createApp, h, ref } from 'vue'
import Checkbox from './components/liquid-glass/controls/GlassCheckbox.vue'
import '../style.css'
const rows=['rounded','circle'].flatMap(shape=>['sm','md','lg'].map(size=>({shape,size})))
const values=ref(rows.map(()=>true))
createApp({ render:()=>rows.map((row,i)=>h(Checkbox,{
 ...row, label:row.shape+' '+row.size, modelValue:values.value[i],
 'onUpdate:modelValue':value=>values.value[i]=value,
})) }).mount('#fixture')`)
await writeFile(resolve(root,'style.css'),'@import "tailwindcss" source(none);\n@source "./src";\n#fixture{display:grid;gap:12px;padding:16px}\n')
const result=await build({root,configFile:false,publicDir:false,plugins:[vue(),tailwind()],logLevel:'error',
 define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{write:false,lib:{entry,name:'CheckboxFixture',formats:['iife']}}})
const files=[result].flat().flatMap(b=>b.output)
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
const errors=[]
async function open(colorScheme,origin){
 const page=await browser.newPage({viewport:{width:320,height:748},colorScheme,reducedMotion:'reduce',deviceScaleFactor:1})
 page.setDefaultTimeout(6500)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>origin&&r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 return page
}
async function contrast(page){
 const pixels=await page.screenshot({animations:'disabled'})
 return page.evaluate(async data=>{
  const img=new Image()
  img.src='data:image/png;base64,'+data
  await img.decode()
  const canvas=document.createElement('canvas')
  canvas.width=img.width;canvas.height=img.height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(img,0,0)
  const luminance=(x,y)=>{
   const rgb=ctx.getImageData(x,y,1,1).data
   return [.2126,.7152,.0722].reduce((acc,weight,i)=>{
    const n=rgb[i]/255
    return acc+weight*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
   },.05)
  }
  return [...document.querySelectorAll('[role=checkbox]')].map(el=>{
   const {left,top,height}=el.getBoundingClientRect()
   const y=Math.floor(top+height/2)
   const outside=luminance(left-3,y),edge=luminance(left,y)
   return Math.max(edge,outside)/Math.min(edge,outside)
  })
 },pixels.toString('base64'))
}
async function checkStandalone(colorScheme){
 const page=await open(colorScheme)
 try {
  const background=colorScheme==='dark'?'#131416':'#fff'
  await page.setContent('<!doctype html><body style="background:'+background+'"><div id="fixture"></div></body>')
  for(const file of files)if(file.type==='asset'&&file.fileName.endsWith('.css'))await page.addStyleTag({content:file.source})
  await page.addScriptTag({content:files.find(f=>f.type==='chunk').code})
  const boxes=await page.getByRole('checkbox').all()
  assert.equal(boxes.length,6)
  const ratios=[]
  for(const [size,lineHeight] of [[16,1.5],[24,2],[32,1.5],[40,2]]){
   await page.evaluate(([s,h])=>Object.assign(document.documentElement.style,{fontSize:s+'px',lineHeight:h}),[size,lineHeight])
   for(const [i,box] of boxes.entries()){
    assert.equal(await box.getAttribute('aria-checked'),'true')
    const dim=await box.evaluate(el=>{
     const r=el.getBoundingClientRect(),mark=el.querySelector('svg').getBoundingClientRect()
     const path=el.querySelector('path').getBoundingClientRect()
     return {edge:[r.width,r.height,mark.width,mark.height],overflow:[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight],
      gap:Math.min(path.left-r.left,r.right-path.right,path.top-r.top,r.bottom-path.bottom)/r.width}
    })
    assert.deepEqual(dim.edge,Array(4).fill([18,22,28][i%3]))
    assert.deepEqual(dim.overflow,[0,0])
    assert.ok(dim.gap>=.19)
    await box.click()
    assert.equal(await box.getAttribute('aria-checked'),'false')
   }
   await boxes.at(-1).blur()
   ratios.push(...await contrast(page))
   for(const box of boxes){
    await box.press('Space')
    assert.equal(await box.getAttribute('aria-checked'),'true')
   }
  }
  console.log(colorScheme,ratios.length,'geometry/toggle checks; minimum unchecked contrast:',Math.min(...ratios).toFixed(2))
  return ratios
 }finally{await page.close()}
}
async function siteImages(dir){
 const server=await preview({configFile:false,logLevel:'error',build:{outDir:dir},preview:{host:'127.0.0.1',port:0}})
 const origin='http://127.0.0.1:'+server.httpServer.address().port
 const images=[]
 try{
  for(const scheme of ['light','dark']){
   const page=await open(scheme,origin)
   try{
    await page.goto(origin+'/docs/checkbox',{waitUntil:'networkidle'})
    const boxes=await page.locator('#app[data-vue-ready=true] article').getByRole('checkbox').all()
    assert.equal(boxes.length,2)
    for(const box of boxes)for(const value of ['false','true']){
     if(await box.getAttribute('aria-checked')!==value)await box.press('Space')
     await box.blur()
     assert.equal(await box.getAttribute('aria-checked'),value)
     images.push(await box.screenshot({animations:'disabled'}))
    }
   }finally{await page.close()}
  }
  return images
 }finally{await server.close()}
}
try{
 const ratios=[...await checkStandalone('light'),...await checkStandalone('dark')]
 assert.ok(Math.min(...ratios)>=3,'Unchecked checkbox must stand out from its background without site theme tokens')
 if(baseline){
  const before=await siteImages(baseline),after=await siteImages(outDir)
  assert.equal(before.length,after.length)
  for(const [i,png] of before.entries())assert.ok(png.equals(after[i]),'Themed site changed at sample '+i)
  console.log('PASS:',before.length,'themed checkbox crops are byte-identical')
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
