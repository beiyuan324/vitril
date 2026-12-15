// Exercise copied SFCs as a Vue consumer with only one registry entry installed.
// Nothing here imports the app's source tree, shared index or site stylesheet.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { build, preview } from 'vite'
import vue from '@vitejs/plugin-vue'
import jsx from '@vitejs/plugin-vue-jsx'
import tailwind from '@tailwindcss/vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const outDir = process.env.REGISTRY_DOCS_DIST || 'dist'
const read = file => readFile(file,'utf8')
const docs = file => read(resolve(outDir,file))
const samples = md => [...md.matchAll(/```vue\n([\s\S]*?)\n```/g)].map(m=>m[1])
await mkdir('.visual',{recursive:true})
const tmp=await mkdtemp(resolve('.visual/registry-docs-'))
const cases=[]
const failures=[]
for(const slug of ['button','checkbox','badge']){
 const root=resolve(tmp,slug)
 const registry=JSON.parse(await docs('r/'+slug+'.json'))
 for(const item of registry.files){
  assert.match(item.target,/^~\/src\/components\/liquid-glass\/(?:[\w-]+\/)*[\w-]+\.(?:ts|tsx|vue)$/)
  const file=resolve(root,item.target.slice(2))
  await mkdir(dirname(file),{recursive:true})
  await writeFile(file,item.content)
 }
 const all=samples(await docs('docs/'+slug+'.md'))
 assert.ok(all.length,slug+' examples are missing')
 assert.deepEqual(samples(await docs('tr/docs/'+slug+'.md')),all)
 const examples=[...new Set(all)]
 for(const [i,text] of examples.entries())await writeFile(resolve(root,'src/Example'+i+'.vue'),text)
 const tsconfig=JSON.parse(await read('tsconfig.json'))
 tsconfig.compilerOptions.paths={'@/*':['./src/*']}
 const project=resolve(root,'tsconfig.json')
 await writeFile(project,JSON.stringify(tsconfig))
 const check=spawnSync(process.execPath,['node_modules/vue-tsc/bin/vue-tsc.js','--noEmit','-p',project],{encoding:'utf8'})
 if(check.status!==0){
  failures.push(slug+': '+(check.stdout||check.stderr||check.error))
  continue
 }
 const entry=resolve(root,'entry.mjs')
 await writeFile(entry,[
  "import { createApp } from 'vue'",
  "import './tailwind.css'",
  ...examples.map((_,i)=>"import Example"+i+" from './src/Example"+i+".vue'"),
  'createApp(['+examples.map((_,i)=>'Example'+i).join(',')+'][window.exampleIndex]).mount("#fixture")',
 ].join('\n'))
 await writeFile(resolve(root,'tailwind.css'),'@import "tailwindcss" source(none);\n@source "./src";\n')
 const result=await build({root,configFile:false,publicDir:false,logLevel:'error',
  plugins:[vue(),jsx(),tailwind()],resolve:{alias:{'@':resolve(root,'src')}},
  define:{'process.env.NODE_ENV':JSON.stringify('production')},
  build:{write:false,lib:{entry,formats:['iife'],name:'RegistryExample'}}})
 const files=[result].flat().flatMap(b=>b.output)
 cases.push({slug,all,examples,files})
 console.log('PASS:',slug,examples.length,'distinct SFCs, isolated typecheck and Tailwind build')
}
if(failures.length)throw Error(failures.join('\n'))

const server=await preview({configFile:false,logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
const errors=[]
async function open(){
 const page=await browser.newPage({viewport:{width:320,height:748},reducedMotion:'reduce',colorScheme:'light'})
 page.setDefaultTimeout(6500)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
 return page
}
async function verifyCopy({slug,all},prefix){
 const page=await open()
 try {
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
   writeText:async text=>(window.copies??=[]).push(text),
  }}))
  const path=prefix+'/docs/'+slug
  await page.goto(origin+path,{waitUntil:'networkidle'})
  const article=page.locator('#app[data-vue-ready=true] article')
  await article.locator('a[href="/r/'+slug+'.json"]').first().waitFor()
  for(const list of await article.getByRole('tablist').all())await list.getByRole('tab').last().press('Enter')
  assert.deepEqual(await article.locator('pre > code').allTextContents(),all)
  for(const pre of await article.locator('pre').all())await pre.locator('..').getByRole('button').press('Enter')
  assert.deepEqual(await page.evaluate(()=>window.copies),all)
  console.log('PASS:',path,all.length,'copies equal exported Markdown')
 }finally{await page.close()}
}
async function verifyExample({slug,files},index) {
 const page=await open()
 try {
  await page.setContent('<!doctype html><div id="fixture"></div>')
  await page.evaluate(i=>{window.exampleIndex=i},index)
  for(const f of files)if(f.type==='asset'&&f.fileName.endsWith('.css'))await page.addStyleTag({content:f.source})
  await page.addScriptTag({content:files.find(f=>f.type==='chunk').code})
  const control=page.locator(slug==='badge'?'[data-glass-badge]':'button')
  await control.waitFor()
  const box=await control.boundingBox()
  assert.equal(box.height,slug==='button'?40:22)
  if(slug==='button'){
   assert.equal(await control.innerText(),'Save')
   await control.press('Enter')
   await page.getByRole('button',{name:'Saved',exact:true}).waitFor()
  }else if(slug==='checkbox'){
   assert.equal(await control.getAttribute('aria-checked'),'true')
   await control.press('Space')
   assert.equal(await control.getAttribute('aria-checked'),'false')
   assert.equal(await control.locator('svg').count(),0)
   await page.getByText('Remember this device',{exact:true}).click()
   assert.equal(await control.getAttribute('aria-checked'),'true')
  }else{
   assert.equal(await control.innerText(),'New')
   assert.equal(await control.locator('canvas').count(),0)
   assert.equal(await control.locator('[aria-hidden=true]').count(),1)
  }
  const surface=slug==='checkbox'?control.locator('svg'):control
  const color=await surface.evaluate(el=>getComputedStyle(el).backgroundColor)
  assert.notEqual(color,'rgba(0, 0, 0, 0)')
  console.log('PASS:',slug,index,box.width+'×'+box.height,color)
 }finally{await page.close()}
}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const c of cases)for(const prefix of ['','/tr'])await verifyCopy(c,prefix)
 for(const c of cases)for(let i=0;i<c.examples.length;i++){
  try{await verifyExample(c,i)}catch(e){failures.push(c.slug+' '+i+': '+e.message)}
 }
 if(failures.length)throw Error(failures.join('\n'))
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
