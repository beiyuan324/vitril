// A site-wide rule can mask missing high-contrast focus styles in the registry.
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {checkComponentPage} from './component-test-page.mjs'

const source=resolve(process.argv[2]??'dist','r/button-group.json')
const pkg=JSON.parse(await readFile(source,'utf8'))
await mkdir('.visual',{recursive:true})
const root=await mkdtemp(resolve('.visual/group-contrast-'))
for(const item of pkg.files){
 assert.match(item.target,/^~\/src\/components\/liquid-glass\/(?:[\w-]+\.(?:ts|tsx|vue)|reka-bridge\.(?:js|d\.ts))$/)
 const dest=resolve(root,item.target.slice(2))
 await mkdir(dirname(dest),{recursive:true})
 await writeFile(dest,item.content)
}
await writeFile(resolve(root,'theme.css'),'@import "tailwindcss" source(none);\n@source "./src";\n#fixture{padding:16px} main>div{padding-block:12px}\n')
const entry=resolve(root,'src/main.js')
await writeFile(entry,`import {createApp,h} from 'vue'
import {GlassButtonGroup as Group,GlassButtonGroupItem as Item,GlassButtonGroupSeparator as Rule} from './components/liquid-glass/GlassButtonGroup.tsx'
import '../theme.css'
const row=()=>[
 h(Item,{'aria-pressed':true},{default:()=>'Bold'}),h(Rule),
 h(Item,{disabled:true},{default:()=>'Italic'}),
 h(Item,{asChild:true,disabled:true},{default:()=>h('a',{href:'#link'},'Link')}),
 h(Item,{reveal:'Undo'},{default:()=>'↶'}),
]
const group=(id,props)=>h(Group,{id,'aria-label':id,...props},{default:row})
createApp({render:()=>h('main',[
 h('div',[group('tinted',{})]),h('div',[group('clear',{material:'clear'})]),
 h('div',[group('column',{orientation:'vertical',size:'sm',disabled:true})]),
 h('div',[h(Group,{id:'nested','aria-label':'Nested'},{default:()=>[group('first',{size:'lg'}),group('second',{disabled:true})]})])
])}).mount('#fixture')`)

async function ring(target,forced){
 const focused=target.and(target.page().locator(':focus-visible'))
 await focused.waitFor()
 const state=await focused.evaluate(el=>{
  const ref=document.createElement('span')
  ref.style.cssText='color:GrayText;outline:2px solid Highlight'
  document.body.append(ref)
  const s=getComputedStyle(el),system=getComputedStyle(ref)
  const visible=s.outlineStyle==='solid'&&s.outlineWidth==='2px'&&s.outlineColor===system.outlineColor&&s.outlineOffset==='-2px'
  const muted=el.ariaDisabled!=='true'||s.color===system.color
  ref.remove()
  return {visible,muted,opacity:s.opacity,shadow:s.boxShadow!=='none',outline:s.outlineStyle}
 })
 if(forced)assert(state.visible&&state.muted&&state.opacity==='1',JSON.stringify(state))
 else assert(state.shadow&&state.outline==='none',JSON.stringify(state))
}
await checkComponentPage(entry,async page=>{
 for(const colorScheme of ['light','dark'])for(const forcedColors of ['none','active']){
  await page.emulateMedia({colorScheme,forcedColors})
  const forced=forcedColors==='active'
  for(const id of ['tinted','clear','column','nested']){
   const bar=page.locator('#'+id),items=bar.locator('button,a'),vertical=id==='column'
   const first=items.first(),next=vertical?'ArrowDown':'ArrowRight'
   await first.press('Home')
   await ring(first,forced)
   if(!vertical){
    await first.hover()
    await page.keyboard.down('Space')
    assert(await first.evaluate(el=>el.matches(':active:hover')))
    await ring(first,forced)
    await page.keyboard.up('Space')
   }
   for(const index of [1,2]){
    await page.keyboard.press(next)
    assert.equal(await items.nth(index).getAttribute('aria-disabled'),'true')
    await ring(items.nth(index),forced)
   }
   await page.keyboard.press('End')
   await ring(items.last(),forced)
   await items.last().locator('[aria-hidden=false]').waitFor()
   if(forced)assert(await bar.getByRole('separator').first().evaluate((el,v)=>{
    const s=getComputedStyle(el)
    return s.opacity==='1'&&(v?s.borderTopWidth:s.borderInlineStartWidth)==='1px'
   },vertical))
  }
 }
},{viewport:{width:808,height:640}})

// Retain the same ring on a slotted menu trigger and after Escape returns.
await checkComponentPage('scripts/fixtures/button-group.mjs',async page=>{
 const trigger=page.locator('[data-key=m]')
 await page.locator('#after').press('Tab')
 await page.keyboard.press('ArrowRight')
 await ring(trigger,true)
 await page.keyboard.press('Enter')
 await page.getByRole('menu').waitFor()
 await page.keyboard.press('Escape')
 await ring(trigger,true)
},{forcedColors:'active'})
console.log('PASS: isolated toolbar high contrast, disabled buttons and links, active hover, labels, separators and menu return')
