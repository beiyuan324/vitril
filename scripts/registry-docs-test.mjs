// Exercise copied SFCs as a Vue consumer with only the documented entries.
// The optional Card widget installs its controls separately from the basic Card.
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
const supported=['button','checkbox','badge','switch','slider','input','action-button','slide-to-confirm','card']
const requested=process.argv.slice(2)
const targets=requested.length?requested:supported
for(const slug of targets)assert.ok(supported.includes(slug),'Unsupported registry example: '+slug)
for(const slug of targets.flatMap(name=>name==='card'?['card','card-widgets']:[name])){
 const widget=slug==='card-widgets'
 const root=resolve(tmp,slug)
 const filesByPath=new Map()
 for(const name of widget?['card','switch','checkbox','slider']:[slug]){
  const registry=JSON.parse(await docs('r/'+name+'.json'))
  for(const item of registry.files){
   assert.match(item.target,/^~\/src\/components\/liquid-glass\/(?:[\w-]+\/)*[\w-]+\.(?:ts|tsx|vue)$/)
   const file=resolve(root,item.target.slice(2))
   if(filesByPath.has(file)){
    assert.equal(item.content,filesByPath.get(file),'Registry conflict: '+item.target)
    continue
   }
   filesByPath.set(file,item.content)
   await mkdir(dirname(file),{recursive:true})
   await writeFile(file,item.content)
  }
 }
 const route=widget?'card':slug
 const all=samples(await docs('docs/'+route+'.md'))
 assert.ok(all.length,slug+' examples are missing')
 assert.deepEqual(samples(await docs('tr/docs/'+route+'.md')),all)
 if(route==='card')assert.equal(all.length,3,'Card hero, usage and widgets')
 const examples=[...new Set(widget?all.slice(-1):slug==='card'?all.slice(0,-1):all)]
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
 cases.push({slug,all,examples,files,palettes:[]})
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
// The switch only shows its accent when on. Read the resulting painted
// color instead of relying on a prop string or a particular color format.
async function accent(control,slug){
 if(slug==='switch'){
  assert.equal(await control.getAttribute('aria-checked'),'false')
  await control.press('Space')
  assert.equal(await control.getAttribute('aria-checked'),'true')
 }
 const track=control.locator(slug==='switch'?'.glass-switch-track':':scope > span:first-child > span')
 return track.evaluate(async el=>{
  await Promise.all(el.getAnimations().map(a=>a.finished))
  return getComputedStyle(el).backgroundColor
 })
}
const live=new Map()
const interactive=['action-button','slide-to-confirm','card']
async function pauseClock(page){
 const now=Date.now()
 await page.clock.install({time:new Date(now)})
 await page.clock.pauseAt(new Date(now+1000))
}
// Drive both the published preview and the clean install with the same keys and
// controlled times. The action's reset, rejection and slide's hold are distinct.
async function snapshot(page,fixture,slug){
 if(slug==='card'){
  const cards=fixture.locator('div[data-glass-host]')
  const painted=await cards.evaluateAll(nodes=>nodes.map(el=>{
   const bounds=el.getBoundingClientRect()
   return bounds.width>0&&bounds.height>0&&el.scrollWidth<=el.clientWidth+1&&getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)'
  }))
  assert.ok(painted.length&&painted.every(Boolean),'Cards must be visible without overflow: '+painted)
  const text=await cards.evaluateAll(nodes=>nodes.map(el=>el.innerText.trim().replace(/\s+/g,' ')))
  const controls=[]
  if(painted.length>1){
   for(const [role,name] of [['switch','Wi-Fi'],['checkbox','Alerts'],['slider','Brightness']]){
    const control=fixture.getByRole(role,{name,exact:true})
    const attr=role==='slider'?'aria-valuenow':'aria-checked'
    controls.push(await control.getAttribute(attr))
    await control.press(role==='slider'?'ArrowRight':'Space')
    controls.push(await control.getAttribute(attr))
   }
   assert.deepEqual(controls,['true','false','true','false','42','43'])
  }
  return {text,controls}
 }
 const action=slug==='action-button'
 const control=action?fixture.locator('button[data-state]'):fixture.getByRole('slider')
 const state=()=>control.evaluate(el=>[el.dataset.state,el.getAttribute('aria-busy'),
  el.matches('button')?el.querySelector('[role=status]').textContent:el.getAttribute('aria-valuetext')])
 const states=[]
 const toggle=fixture.getByRole('checkbox',{name:'Fail next request'})
 if(action&&await toggle.count()){
  await toggle.press('Space')
  await control.press('Enter')
  await page.clock.runFor(410)
  assert.deepEqual(await state(),['idle','false','Retry'])
  assert.equal(await toggle.isChecked(),false)
 }
 if(!action){
  await control.press('Space')
  await page.clock.runFor(1100)
  assert.deepEqual(await state(),['idle','false',null])
 }
 const label=action?await control.locator(':scope > .sr-only').first().textContent():await control.getAttribute('aria-label')
 const height=(await control.boundingBox()).height
 await control.press(action?'Enter':'End')
 for(const ms of action?[30,380,1780,30]:[30,1320,100,1100,100,1300,200]){
  await page.clock.runFor(ms)
  states.push(await state())
  if(states.length===1&&action){
   assert.deepEqual(states[0],['pending','true','Publishing…'])
   assert.notEqual(await control.locator('[data-glass-spin]').evaluate(el=>getComputedStyle(el).animationName),'glass-spin')
  }
 }
 return {label,height,states}
}
async function verifyCopy({slug,all,examples,palettes},prefix){
 const page=await open()
 try {
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{
   writeText:async text=>(window.copies??=[]).push(text),
  }}))
  const path=prefix+'/docs/'+slug
  await page.goto(origin+path,{waitUntil:'networkidle'})
  const article=page.locator('#app[data-vue-ready=true] article')
  await article.locator('a[href="/r/'+slug+'.json"]').first().waitFor()
  if(slug==='card'){
   const paragraphs=await article.locator('p').allTextContents()
   assert.ok(paragraphs.some(p=>['switch','checkbox','slider'].every(name=>p.includes(name))),path+' must identify all three optional registries')
  }
  if(slug==='action-button'){
   const explanation=article.locator('p').filter({hasText:'Fail next request'})
   assert.match(await explanation.textContent(),/:reset-after="1800"/)
  }
  if(interactive.includes(slug)&&slug!=='card')await pauseClock(page)
  for(const list of await article.getByRole('tablist').all()){
   const tabs=list.getByRole('tab')
   const panel=async tab=>page.locator('[id="'+await tab.getAttribute('aria-controls')+'"]')
   const hasTrack=slug==='switch'||slug==='slider'
   const color=hasTrack?await accent((await panel(tabs.first())).getByRole(slug),slug):null
   const preview=interactive.includes(slug)?await snapshot(page,await panel(tabs.first()),slug):null
   await tabs.last().press('Enter')
   if(preview){
    const code=await (await panel(tabs.last())).locator('pre > code').textContent()
    if(!live.has(code))live.set(code,[])
    live.get(code).push({path,preview})
   }
   if(color){
    const text=await (await panel(tabs.last())).locator('pre > code').textContent()
    const index=examples.indexOf(text)
    assert.ok(index>=0)
    palettes.push({path,index,color})
   }
  }
  assert.deepEqual(await article.locator('pre > code').allTextContents(),all)
  for(const pre of await article.locator('pre').all())await pre.locator('..').getByRole('button').press('Enter')
  assert.deepEqual(await page.evaluate(()=>window.copies),all)
  console.log('PASS:',path,all.length,'copies equal exported Markdown')
 }finally{await page.close()}
}
async function verifyForm(page,slug,index,palettes){
 if(slug==='input'){
  const field=page.getByRole('textbox',{name:'Website'})
  await page.getByText('https://',{exact:true}).waitFor()
  await page.getByText('.com',{exact:true}).waitFor()
  assert.equal(await field.getAttribute('placeholder'),'your-site')
  await field.fill('example')
  await field.press('Tab')
  const clear=page.getByRole('button',{name:'Clear',exact:true})
  assert.ok(await clear.evaluate(el=>document.activeElement===el))
  await clear.press('Enter')
  assert.equal(await field.inputValue(),'')
  assert.ok(await field.evaluate(el=>document.activeElement===el))
  console.log('PASS:',slug,index,'both slots, typed text, clear and focus return')
  return
 }
 const control=page.getByRole(slug,{name:slug==='switch'?'Notifications':'Volume',exact:true})
 const actual=await accent(control,slug)
 if(slug==='switch'){
  await control.click()
  assert.equal(await control.getAttribute('aria-checked'),'false')
 }else{
  assert.equal(await control.getAttribute('aria-valuenow'),'50')
  for(const [key,value] of [['End','100'],['Home','0'],['ArrowRight','1']]){
   await control.press(key)
   assert.equal(await control.getAttribute('aria-valuenow'),value)
  }
 }
 const matches=palettes.filter(p=>p.index===index)
 assert.equal(new Set(matches.map(m=>m.path)).size,2,'Expected live previews in both languages')
 for(const m of matches)assert.equal(actual,m.color,m.path+' copied '+actual+' vs preview '+m.color)
 console.log('PASS:',slug,index,'interaction and matching accent',actual)
}
async function verifyExample({slug,files,palettes,examples,all},index) {
 const page=await open()
 try {
  await page.setContent('<!doctype html><div id="fixture"></div>')
  await page.evaluate(i=>{window.exampleIndex=i},index)
  for(const f of files)if(f.type==='asset'&&f.fileName.endsWith('.css'))await page.addStyleTag({content:f.source})
  await page.addScriptTag({content:files.find(f=>f.type==='chunk').code})
  if(interactive.includes(slug)||slug==='card-widgets'){
   const fixture=page.locator('#fixture')
   if(!slug.startsWith('card'))await pauseClock(page)
   const source=examples[index]
   const sweep=slug==='action-button'&&source===all.at(-1)
   if(sweep)assert.equal(await fixture.locator('output').count(),0)
   const result=await snapshot(page,fixture,slug==='card-widgets'?'card':slug)
   if(sweep){
    assert.equal(await fixture.locator('output').textContent(),'Page updated')
    assert.equal(result.states.at(-1)[0],'success')
   }else{
    const refs=live.get(source)||[]
    assert.equal(new Set(refs.map(r=>r.path)).size,2,'Missing live previews')
    for(const {path,preview} of refs)assert.deepEqual(result,preview,path+': '+JSON.stringify(result)+' vs '+JSON.stringify(preview))
   }
   if(slug==='action-button'){
    const reset=source===all[2]
    assert.deepEqual(result.states.map(s=>s[0]),['pending','success','success',reset?'idle':'success'])
    if(reset)assert.equal(await fixture.getByRole('checkbox',{name:'Fail next request'}).count(),1)
   }
   if(slug.startsWith('card'))assert.equal(result.text.length,slug==='card'?1:3)
   console.log('PASS:',slug,index,JSON.stringify(result))
   return
  }
  if(['switch','slider','input'].includes(slug)){
   await verifyForm(page,slug,index,palettes)
   return
  }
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
 for(const c of cases)if(c.slug!=='card-widgets')for(const prefix of ['','/tr'])await verifyCopy(c,prefix)
 for(const c of cases)for(let i=0;i<c.examples.length;i++){
  try{await verifyExample(c,i)}catch(e){failures.push(c.slug+' '+i+': '+e.message)}
 }
 if(failures.length)throw Error(failures.join('\n'))
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
