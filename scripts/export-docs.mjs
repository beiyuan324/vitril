import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import './generate-registry.mjs'
const src=readFileSync('src/docs/vue-examples.ts','utf8')
const {outputText}=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}})
const {fullLibraryExamples,vueExampleFor}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'))
const nav=JSON.parse(readFileSync('src/docs/data/navigation.json','utf8'))
const changes=JSON.parse(readFileSync('src/docs/data/releases.json','utf8'))
const fence=String.fromCharCode(96).repeat(3)
const vueSample=(slug,variant,source)=>fence+'vue\n'+(source&&variant?.endsWith('.vue')?source:vueExampleFor(slug,variant))+'\n'+fence
const et=(s)=>String(s??'').replace(/\|/g,'\\|').replace(/\r?\n/g,' ')
const langTitle={en:'Vitril',tr:'Vitril'}
const localNotes={
 en:'Vue 3 files; MIT. Upstream terminology and descriptions are preserved for context. The Vue examples below show the Vue API. The upstream React registry and this local Vue registry are different.',
 tr:'Vue 3 dosyaları; MIT lisansı. Açıklamalar özgün projeyi temel alır. Aşağıdaki Vue örnekleri Vue API biçimini gösterir. Özgün React kaydı bu yerel Vue kaydından ayrıdır.',
}
function textFor(block,lang,page){
 switch(block.type){
  case 'p':return block.text[lang]
  case 'note':return '> '+block.text[lang]
  case 'h':return '## '+block.text[lang]
  case 'list':return block.items.map(x=>'- '+x[lang]).join('\n')
  case 'when':return '### Use it for\n'+block.use.map(x=>'- '+x[lang]).join('\n')+'\n\n### Not for\n'+block.avoid.map(x=>'- '+x[lang]).join('\n')
  case 'example':return '### '+(block.title?.[lang]??'Vue example')+'\n\n'+vueSample(page.slug,block.id)
  case 'code':return vueSample(page.slug,block.title??'',block.code)
  case 'install':{
   const link='[/r/'+block.item+'.json](/r/'+block.item+'.json)'
   const item=JSON.parse(readFileSync('public/r/'+block.item+'.json','utf8'))
   const requires=['Vue 3.5','Tailwind CSS 4', ...item.dependencies]
   if(item.files.some(file=>file.path.endsWith('.tsx')))requires.push('@vitejs/plugin-vue-jsx')
   const extra=fullLibraryExamples[block.item]
   return (lang==='tr'?'Vue kaynak kaydı: ':'Vue source registry: ')+link+' · '+requires.join(', ')+'.'
    +(extra?'\n\n'+extra[lang]+': [/r/liquid-glass.json](/r/liquid-glass.json) · reka-ui, @vitejs/plugin-vue-jsx.':'')
  }
  case 'props':{
   const header=page.slug==='toast'
    ? (lang==='tr'?'| Vue API | Tür | Varsayılan | Açıklama |':'| Vue API | Type | Default | Notes |')
    :'| Upstream property | Type | Default | Notes |'
   return header+'\n| --- | --- | --- | --- |\n'+block.rows.map(row=>[row.name,page.slug==='toast'?'`'+row.type+'`':row.type,row.default,row.description[lang]].map(et).join(' | ')).join('\n')
  }
  case 'index':return nav.filter(x=>x.group==='components').map(x=>'- ['+x.title[lang]+']('+x.slug+'.md)').join('\n')
  case 'frameworks':return 'Vue 3; upstream React original available separately.'
  default:return ''
 }
}
for(const lang of ['en','tr']){
 const root='public'+(lang==='tr'?'/tr':'')
 mkdirSync(root+'/docs',{recursive:true})
 const pages=nav.map(x=>JSON.parse(readFileSync('src/docs/data/'+x.slug+'.json','utf8')))
 const docTexts=[]
 for(const page of pages){
  const headings=['# '+page.title[lang],page.description[lang],'> '+localNotes[lang]]
  if(page.hero)headings.push(vueSample(page.slug,page.hero))
  const content=headings.concat(page.blocks.map(block=>textFor(block,lang,page))).filter(Boolean).join('\n\n')+'\n'
  writeFileSync(root+'/docs/'+page.slug+'.md',content)
  docTexts.push(content)
 }
 const index=['# '+langTitle[lang],localNotes[lang],'## Documentation',...pages.map(x=>'- ['+x.title[lang]+'](docs/'+x.slug+'.md): '+x.description[lang]),'','[Source registry](/r/liquid-glass.json)'].join('\n')+'\n'
 writeFileSync(root+'/llms.txt',index)
 writeFileSync(root+'/llms-full.txt',index+'\n'+docTexts.join('\n---\n\n'))
 const changelog=['# Upstream release history',localNotes[lang],...changes.map(x=>'## v'+x.version+' · '+x.date+'\n\n'+x.changes.map(c=>'- **'+c.kind+'** '+c.text[lang]).join('\n'))].join('\n\n')+'\n'
 writeFileSync(root+'/changelog.md',changelog)
}
writeFileSync('public/font-licenses.txt',readFileSync('THIRD_PARTY_NOTICES.txt','utf8')+'\n\n'+readFileSync('scripts/reka-bridge-notices.txt','utf8'))
console.log('Generated English and Turkish Markdown and AI exports')
