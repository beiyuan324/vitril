// Isolated Tailwind 4 consumer: no site typography, themes or overflow rules.
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {checkComponentPage} from './component-test-page.mjs'
import {flatTextContrast} from './flat-text-contrast.mjs'

const pkg=JSON.parse(await readFile(resolve(process.argv[2]??'dist','r/badge.json'),'utf8'))
await mkdir('.visual',{recursive:true})
const root=await mkdtemp(resolve('.visual/badge-type-'))
for(const item of pkg.files){
 assert.match(item.target,/^~\/src\/components\/liquid-glass\/[\w-]+\.(?:ts|tsx|vue)$/)
 const dest=resolve(root,item.target.slice(2))
 await mkdir(dirname(dest),{recursive:true})
 await writeFile(dest,item.content)
}
await writeFile(resolve(root,'skin.css'),'@import "tailwindcss" source(none);\n@source "./src";\nsection{display:flex;flex-direction:column;align-items:start;gap:12px;padding:12px}\n')
const entry=resolve(root,'src/main.js')
await writeFile(entry,`import {h,createApp} from 'vue'
import {GlassBadge} from './components/liquid-glass/GlassBadge.tsx'
import '../skin.css'
createApp({render:()=>[
 h('section',{lang:'tr'},[
  h(GlassBadge,{text:'İşlem sırada'}),
  h(GlassBadge,{text:'Öğe güncellendi',dotColor:'#ffd60a',class:'bg-[#ff375f] text-neutral-950'}),
  h(GlassBadge,{text:'İçeriği paylaş',dotColor:'#ff9f0a',class:'bg-[#bf5af2] text-neutral-950'}),
  h(GlassBadge,{text:'Şifre değiştirildi',class:'bg-black text-white'}),
 ]),
 h('div',{id:'row',style:'display:flex;height:64px'},[h(GlassBadge,{text:'New'})]),
 h('div',{id:'narrow',style:'width:130px'},[h(GlassBadge,{text:'İşlem değerlendirmeye alındı',dotColor:'#fff'})]),
]}).mount('#fixture')`)

await checkComponentPage(entry,async page=>{
 const cdp=await page.context().newCDPSession(page)
 const tr=page.locator('section'),labels=tr.locator('.truncate')
 await tr.waitFor()
 for(const [width,size,colorScheme]of [[320,16,'light'],[393,16,'dark'],[320,32,'dark'],[393,32,'light']]){
  const id=[width,size,colorScheme].join('/')
  await page.setViewportSize({width,height:500})
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:size*13/16}})
  await page.emulateMedia({colorScheme})
  await page.evaluate(s=>{document.body.style.backgroundColor=s==='dark'?'#111':'white'},colorScheme)
  assert.equal(await page.locator('#row [data-glass-badge]').evaluate(el=>el.offsetHeight),Math.max(22,size),id+' fixed or stretched badge')
  assert(await page.locator('#narrow .truncate').evaluate(el=>el.scrollWidth>el.clientWidth&&getComputedStyle(el).textOverflow==='ellipsis'&&el.parentElement.offsetWidth<=130),id+' horizontal truncation')
  assert.equal(await labels.count(),4)
  const colors=await labels.evaluateAll(flatTextContrast)
  assert(colors.every(c=>c.ratio>=4.5),id+' badge contrast: '+JSON.stringify(colors))
  assert(await labels.evaluateAll((tags,sz)=>tags.every(t=>parseFloat(getComputedStyle(t).fontSize)===sz*.75&&t.scrollWidth<=t.clientWidth+1&&t.offsetHeight<=t.parentElement.clientHeight),size),id+' text bounds')
  // DOM heights alone do not see a missing dot on İ or a clipped cedilla.
  // With no horizontal overflow, removing the clip must not change the ink.
  const rendered=await tr.screenshot()
  await labels.evaluateAll(tags=>tags.forEach(t=>t.style.overflow='visible'))
  const reference=await tr.screenshot()
  await labels.evaluateAll(tags=>tags.forEach(t=>t.style.overflow=''))
  assert(rendered.equals(reference),id+' diacritics clipped')
 }
},{viewport:{width:320,height:500}})
console.log('PASS: standalone Turkish badge accents, narrow ellipsis and stable normal height in both themes')
