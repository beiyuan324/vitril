import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
const docs=JSON.parse(readFileSync('src/docs/data/navigation.json','utf8'))
for(const prefix of ['','/tr']){
 const path=prefix?'dist/tr/index.html':'dist/index.html'
 const front=readFileSync(path,'utf8')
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
  assert.match(content,/<h1[^>]*>/,out)
  assert.match(content,/id="initial-vue-doc"/,out)
  assert.ok(content.includes(page.title[prefix?'tr':'en']),out)
 }
 for(const page of ['changelog','sponsors','404'])assert.ok(existsSync('dist'+prefix+'/'+page+'.html'))
}
assert.ok(existsSync('dist/r/liquid-glass.json'))
const registry=JSON.parse(readFileSync('dist/r/liquid-glass.json','utf8'))
assert.equal(registry.name,'liquid-glass')
assert.equal(registry.title,'Vitril')
assert.ok(registry.files.some(f=>f.path.endsWith('GlassAccordion.vue')))
assert.ok(registry.files.some(f=>f.path.endsWith('GlassSearch.vue')))
assert.ok(registry.files.every(f=>f.target.startsWith('~/src/components/liquid-glass/')))
assert.equal(registry.files.some(f=>/(?:from|import) ['"]react(?:-dom)?['"]/.test(f.content)),false)
console.log('PASS: localized prerendered pages and Vue registry')
