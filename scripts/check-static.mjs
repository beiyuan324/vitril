import { publicLayers } from './public-layers.mjs'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
const docs=JSON.parse(readFileSync('src/docs/data/navigation.json','utf8'))
// A cold docs visit should not wait for the app entry to discover the
// route import. Do not preload the heavier live examples or the docs
// route on other pages (including the fallback for /demo).
const docsChunks=readdirSync('dist/assets').filter(name=>/^Docs-.+\.js$/.test(name))
assert.equal(docsChunks.length,1,'Expected a separately loaded docs route')
const docsHint=`<link rel="modulepreload" crossorigin href="/assets/${docsChunks[0]}">`
const routeHints=html=>html.match(/<link rel="modulepreload"[^>]*href="[^"]*\/Doc(?:s|ExampleContent)-[^"]+"[^>]*>/g)??[]
for(const prefix of ['','/tr']){
 const path=prefix?'dist/tr/index.html':'dist/index.html'
 const front=readFileSync(path,'utf8')
 assert.deepEqual(routeHints(front),[],path)
 assert.match(front,/<h1[^>]*>/)
 assert.ok(front.includes('<title>Vitril</title>'))
 assert.ok(front.includes('aria-label="Vitril"'))
 assert.ok(front.includes('https://github.com/beiyuan324/vitril'))
 assert.ok(front.includes('https://github.com/bilalgursen/liquid-glass'))
 assert.ok(readFileSync('dist'+prefix+'/llms.txt','utf8').startsWith('# Vitril\n'))
 assert.match(front,/data-prerender-path/)
 for(const page of docs){
  const out='dist'+prefix+'/docs'+(page.slug==='introduction'?'':'/'+page.slug)+'.html'
  assert.ok(existsSync(out),out)
  const content=readFileSync(out,'utf8')
  assert.deepEqual(routeHints(content),[docsHint],out)
  assert.match(content,/<h1[^>]*>/,out)
  assert.match(content,/id="initial-vue-doc"/,out)
  const markdown=readFileSync('dist'+prefix+'/docs/'+page.slug+'.md','utf8')
  assert.doesNotMatch(markdown,/@ui-sdk\/react|@hugeicons\/react|React 19|Needs UI SDK|UI SDK gerektirir/,out)
  if(page.group==='components'){
   // Source entries ship only their dependency closure, not the shared index.
   const entry=JSON.parse(readFileSync('dist/r/'+page.slug+'.json','utf8'))
   const files=new Set(entry.files.map(f=>f.target.slice('~/src/'.length)))
   const linked=name=>content.includes('href="/r/'+name+'.json"')&&markdown.includes('(/r/'+name+'.json)')
   assert.ok(linked(page.slug),out)
   const examples=[...markdown.matchAll(/```vue\n([\s\S]*?)\n```/g)]
   const canImport=([,file])=>['','.ts','.tsx'].some(ext=>files.has(file+ext))
   const standalone=examples.map(([,code])=>[...code.matchAll(/from ['"]@\/([^'"]+)['"]/g)].every(canImport))
   assert.ok(standalone.some(Boolean),'No standalone example for '+out)
   if(standalone.includes(false))assert.ok(linked('liquid-glass'),'Missing full source for '+out)
  }
  assert.ok(content.includes(page.title[prefix?'tr':'en']),out)
 }
 for(const page of ['changelog','sponsors','404']){
  const out='dist'+prefix+'/'+page+'.html'
  assert.ok(existsSync(out))
  assert.deepEqual(routeHints(readFileSync(out,'utf8')),[],out)
 }
}
assert.ok(existsSync('dist/r/liquid-glass.json'))
const registry=JSON.parse(readFileSync('dist/r/liquid-glass.json','utf8'))
assert.equal(registry.name,'liquid-glass')
assert.equal(registry.title,'Vitril')
assert.ok(registry.files.some(f=>f.path.endsWith('GlassAccordion.vue')))
assert.ok(registry.files.some(f=>f.path.endsWith('GlassSearch.vue')))
assert.ok(registry.files.every(f=>f.target.startsWith('~/src/components/liquid-glass/')))
assert.equal(registry.files.some(f=>/(?:from|import) ['"]react(?:-dom)?['"]/.test(f.content)),false)
for(const name of ['liquid-glass','slider']){
 const entry=JSON.parse(readFileSync('dist/r/'+name+'.json','utf8'))
 const source=entry.files.find(f=>f.path.endsWith('/GlassCounter.ts'))?.content
 assert.equal(source,readFileSync('src/components/liquid-glass/GlassCounter.ts','utf8'))
 assert.doesNotMatch(source,/t-reel-(?:col|digit|sizer)|spinning-counter|transitions\.dev/i)
}
console.log('PASS: localized prerendered pages and Vue registry')

// Installing one overlay must deliver the patched implementation without
// requiring a consumer plugin, npm lifecycle scripts or the rest of the kit.
const entries=JSON.parse(readFileSync('dist/r/index.json','utf8'))
assert.equal(entries.length,23)
assert.equal(readFileSync('dist/r/vitril-layers.mjs','utf8'),publicLayers)
assert.equal(readFileSync('dist/r/vitril-layers.d.mts','utf8'),readFileSync('scripts/vitril-layers.d.mts','utf8'))
const expectedBridge=readFileSync('src/components/liquid-glass/reka-bridge.js','utf8')
const expectedTypes=readFileSync('src/components/liquid-glass/reka-bridge.d.ts','utf8')
const notices=readFileSync('scripts/reka-bridge-notices.txt','utf8')
assert.ok(expectedBridge.includes(notices))
assert.ok(readFileSync('dist/font-licenses.txt','utf8').includes(notices))
const bridged=[]
for(const {name} of entries){
 const {files,dependencies}=JSON.parse(readFileSync('dist/r/'+name+'.json','utf8'))
 const bridge=files.filter(file=>file.target.endsWith('/reka-bridge.js'))
 const types=files.filter(file=>file.target.endsWith('/reka-bridge.d.ts'))
 if(!bridge.length&&!types.length)continue
 assert.equal(bridge.length,1,name)
 assert.equal(types.length,1,name)
 assert.equal(bridge[0].content,expectedBridge,name)
 assert.equal(types[0].content,expectedTypes,name)
 assert.deepEqual(dependencies,['reka-ui@2.12.0'],name)
 bridged.push(name)
}
assert.deepEqual(bridged.sort(),['accordion','button-group','dialog','dropdown-menu','liquid-glass','menu','popover','select','toast'])
console.log('PASS: 9 standalone registry entries share the same patched overlay runtime, declarations and notices')
