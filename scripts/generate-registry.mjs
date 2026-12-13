import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, relative, resolve, sep } from 'node:path'

const root=resolve('src/components/liquid-glass')
const mimeType='registry:file'
const componentFiles={
 'button':'GlassButton.vue','action-button':'GlassActionButton.tsx','tabs':'GlassTabs.vue','badge':'GlassBadge.tsx',
 'slide-to-confirm':'GlassSlideToConfirm.tsx','card':'GlassCard.vue','button-group':'GlassButtonGroup.tsx',
 'slider':'controls/GlassRangeSlider.vue','switch':'controls/GlassSwitch.vue','checkbox':'controls/GlassCheckbox.vue',
 'select':'GlassSelect.vue','dropdown-menu':'GlassDropdownMenu.ts','menu':'GlassMenu.vue','popover':'GlassPopover.vue',
 'dialog':'GlassDialog.vue','accordion':'GlassAccordion.vue','input':'GlassInput.vue','search':'GlassSearch.vue',
 'toast':'GlassToaster.vue','date-reel':'GlassDateReel.vue','sweep':'glass-sweep.ts','carousel':'GlassCarousel.vue','liquid-glass':'index.ts',
}
function dependency(base,wanted){
 const join=resolve(dirname(base),wanted)
 for(const candidate of [join,join+'.ts',join+'.tsx',join+'.vue',resolve(join,'index.ts')]){
  if(candidate.startsWith(root+sep)&&existsSync(candidate)&&['.ts','.tsx','.vue'].includes(extname(candidate)))return candidate
 }
 throw new Error('Unresolved local registry dependency '+wanted+' in '+relative(root,base))
}
function collect(entry){
 const seen=new Map()
 function visit(file){
  if(seen.has(file))return
  const content=readFileSync(file,'utf8');seen.set(file,content)
  const imports=content.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*)['"](\.[^'"]+)['"]/g)
  for(const [,id] of imports)visit(dependency(file,id))
 }
 visit(resolve(root,entry))
 return [...seen].map(([path,content])=>({
  path:'registry/liquid-glass/'+relative(root,path).split(sep).join('/'), type:mimeType,
  target:'~/src/components/liquid-glass/'+relative(root,path).split(sep).join('/'), content,
 }))
}
const schema='https://shadcn-vue.com/schema/registry-item.json'
const dirnameOut='public/r'
mkdirSync(dirnameOut,{recursive:true})
const registry=[]
for(const [name,entry] of Object.entries(componentFiles)){
 const files=collect(entry)
 const dependencies=files.some(file=>file.content.includes("'reka-ui'"))?['reka-ui']:[]
 const item={$schema:schema,name,type:'registry:block',
  title:name==='liquid-glass'?'Liquid Glass UI · Vue':name.split('-').map(x=>x[0].toUpperCase()+x.slice(1)).join(' '),
  description:'Vue component source for the Liquid Glass UI port (MIT).',
  dependencies, files}
 writeFileSync(dirnameOut+'/'+name+'.json',JSON.stringify(item)+'\n')
 registry.push({name,title:item.title,type:item.type,url:'/r/'+name+'.json'})
}
writeFileSync(dirnameOut+'/index.json',JSON.stringify(registry,null,2)+'\n')
const license=readFileSync('LICENSE','utf8')
writeFileSync(dirnameOut+'/LICENSE.txt',license)
console.log('Generated '+registry.length+' installable Vue registry entries in /r/')
