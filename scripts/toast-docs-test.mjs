// Production EN/TR copy and links must work with just the single Toast registry entry.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { build, preview } from 'vite'
import vue from '@vitejs/plugin-vue'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const read = file => readFile(file,'utf8')
const outDir = process.env.TOAST_DOCS_DIST || 'dist'
const root = file => resolve(outDir,file)
const registry = JSON.parse(await read(root('r/toast.json')))
const full = JSON.parse(await read(root('r/liquid-glass.json')))
assert.deepEqual(registry.dependencies,['reka-ui@2.12.0'])
const examples = md => [...md.matchAll(/```vue\n([\s\S]*?)\n```/g)].map(m=>m[1])
const source = examples(await read(root('docs/toast.md')))
assert.equal(source.length,6)
assert.equal(new Set(source).size,6,'the six examples must not repeat one generic snippet')
await mkdir('.visual',{recursive:true})
const isolated = await mkdtemp(resolve('.visual/toast-docs-'))
for(const item of registry.files) {
 assert.match(item.target,/^~\/src\/components\/liquid-glass\/(?:[\w-]+\.(?:vue|ts)|reka-bridge\.(?:js|d\.ts))$/)
 const path = item.target.slice(2)
 assert.equal(item.content,full.files.find(x=>x.target===item.target)?.content)
 assert.equal(item.content,await read(path))
 const dest = resolve(isolated,path)
 await mkdir(dirname(dest),{recursive:true})
 await writeFile(dest,item.content)
}
for(const [i,code] of source.entries()) await writeFile(resolve(isolated,'Example'+i+'.vue'),code)
const config = JSON.parse(await read('tsconfig.json'))
config.compilerOptions.paths = {'@/*':['./src/*']}
config.include = ['src/**/*','Example*.vue']
const project = resolve(isolated,'tsconfig.json')
await writeFile(project,JSON.stringify(config))
execFileSync(process.execPath,['node_modules/vue-tsc/bin/vue-tsc.js','--noEmit','-p',project],{stdio:'inherit'})
const entry=resolve(isolated,'entry.mjs')
await writeFile(entry,[
 "import { createApp } from 'vue'",
 ...source.map((_,i)=>"import Example"+i+" from './Example"+i+".vue'"),
 'createApp(['+source.map((_,i)=>'Example'+i).join(',')+'][window.exampleIndex]).mount("#fixture")',
].join('\n'))
const built = await build({root:isolated, configFile:false, publicDir:false, logLevel:'error', plugins:[vue()],
 define:{'process.env.NODE_ENV':JSON.stringify('production')},resolve:{alias:{'@':resolve(isolated,'src')}},
 build:{write:false,lib:{entry,formats:['iife'],name:'ToastExamples'}}})
const output = [built].flat().flatMap(b=>b.output)
const server = await preview({configFile:false, logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:4393,strictPort:true}})
const origin = 'http://127.0.0.1:4393'
let browser
const errors=[]
async function open(width=320){
 const page = await browser.newPage({viewport:{width,height:748},colorScheme:width===320?'light':'dark',reducedMotion:'reduce'})
 page.setDefaultTimeout(7000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 return page
}
async function checkPage(prefix,width) {
 const path=prefix+'/docs/toast'
 const page = await open(width)
 try {
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async x=>{window.copied=x}}}))
  await page.goto(origin+path,{waitUntil:'networkidle'})
  const article=page.locator('#app[data-vue-ready=true] article')
  const md=await read(root(path.slice(1)+'.md'))
  assert.deepEqual(examples(md),source)
  assert.ok((await read(root(prefix.slice(1)+(prefix?'/':'')+'llms-full.txt'))).includes(md))
  const legacy=/@ui-sdk|ReactNode|maxVisible|onDismiss|dismissible|priority|GlassToast(?:Title|Description|Action|Close)|\.tsx|gather=\{false\}/
  assert.doesNotMatch(md,legacy)
  assert.doesNotMatch(md,/JSX plugin/)
  assert.match(await article.locator('summary').innerText(),/React/)
  await article.locator('summary').press('Enter')
  assert.match(await article.locator('details').innerText(),prefix?/ayrı kuyruklar/:/separate queues/)
  assert.doesNotMatch(await article.innerText(),legacy)
  assert.ok(md.includes('reka-ui') && md.includes('Infinity') && md.includes('#item'))
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false)
  const links=await article.locator('a[href]').evaluateAll(els=>els.map(x=>x.getAttribute('href')))
  for(const url of [path+'.md','/r/toast.json','/demo']){
   assert.ok(links.includes(url),url+' must be linked')
   const response=await page.request.get(origin+url)
   assert.equal(response.status(),200)
   if(url.endsWith('.md'))assert.equal(await response.text(),md)
   if(url.endsWith('.json'))assert.deepEqual(await response.json(),registry)
  }
  // These examples mount independent queues with the same shortcut. The
  // earlier document listener must not take over a visit to another stack.
  const notify=article.getByRole('button',{name:'Notify',exact:true})
  const message=article.getByRole('button',{name:'New message',exact:true})
  await notify.press('Enter')
  await message.press('Enter')
  const tile=page.locator('[data-glass-toast]').filter({hasText:'design team'})
  await tile.getByText('New message',{exact:true}).click()
  await tile.and(page.locator(':focus')).waitFor()
  await page.keyboard.press('Shift+F6')
  assert.ok(await tile.evaluate(el=>el===document.activeElement))
  await page.keyboard.press('F6')
  assert.ok(await message.evaluate(el=>el===document.activeElement),'F6 must return from this queue to its own trigger')
  const tabs=article.getByRole('tablist')
  assert.equal(await tabs.count(),3)
  for(const tab of await tabs.all())await tab.getByRole('tab').last().press('Enter')
  const code=article.locator('pre > code')
  assert.deepEqual(await code.allTextContents(),source)
  for(const [i,pre] of (await article.locator('pre').all()).entries()){
   await pre.locator('..').getByRole('button').press('Enter')
   await page.waitForFunction(text=>window.copied===text,source[i])
  }
  await article.locator('a[href="/demo"]').press('Enter')
  await page.waitForURL(origin+'/demo')
  await page.getByRole('button',{name:'显示三条通知',exact:true}).waitFor()
  console.log('PASS:',path,width,'six copied SFCs, registry, Markdown and demo links')
 } finally {await page.close()}
}
async function checkExample(index) {
 const page=await open()
 try {
  await page.setContent('<!doctype html><html data-glass-profile="performance"><body><div id="fixture"></div></body></html>')
  await page.evaluate(i=>{window.exampleIndex=i},index)
  for(const part of output)if(part.type==='asset'&&part.fileName.endsWith('.css'))await page.addStyleTag({content:part.source})
  await page.addScriptTag({content:output.find(x=>x.type==='chunk').code})
  const press=name=>page.getByRole('button',{name,exact:true}).press('Enter')
  const shown=text=>page.getByText(text,{exact:true}).waitFor({state:'visible'})
  // Wait for the leaving tile to detach too, before reopening with the same title.
  const empty=()=>page.waitForFunction(()=>!document.querySelector('[data-glass-toast]'))
  if(index===0){await press('Notify');await shown('Changes saved')}
  if(index===1){
   const start=page.getByRole('button',{name:'Start save'})
   const finish=page.getByRole('button',{name:'Finish save'})
   assert.ok(await finish.isDisabled())
   await press('Start save');await shown('Saving…');assert.ok(await start.isDisabled())
   await press('Dismiss');await empty();assert.ok(await start.isEnabled())
   await press('Start save');await shown('Saving…');await press('Finish save');await shown('Changes saved')
   await press('Dismiss all');await empty()
  }
  if(index===2){
   for(const name of ['Success','Info','Warning','Error']){
    await press(name);await page.locator('[data-glass-toast][data-front]').getByText(name,{exact:true}).waitFor()
   }
   await press('Promise');await shown('Photos uploaded')
  }
  if(index===3){await press('Archive');await press('Undo');await shown('Restored');await press('Archive');await press('Keep');await shown('Kept')}
  if(index===4){await press('New message');await press('Reply');await shown('Replying to the design team')}
  if(index===5){await press('Export');await shown('report.pdf');await press('Done');await empty()}
  console.log('PASS: copied Vue example',index+1)
 } finally {await page.close()}
}
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const locale of ['','/tr'])for(const width of [320,1280])await checkPage(locale,width)
 for(let n=0;n<source.length;n++)await checkExample(n)
 assert.deepEqual(errors,[])
} finally {await browser?.close();await server.close()}
