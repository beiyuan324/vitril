import {dirname} from 'node:path'
import {mkdir,readFile,rename,writeFile} from 'node:fs/promises'
import {render} from '../.ssr/entry-server.js'
const template=await readFile('dist/index.html','utf8')
// Keep the client manifest with the build inputs, outside the published site.
// Only prerendered docs need this route chunk on every visit. Start it alongside
// the main module, without eagerly loading examples or unrelated routes.
await rename('dist/.vite/manifest.json','.ssr/client-manifest.json')
const manifest=JSON.parse(await readFile('.ssr/client-manifest.json','utf8'))
const docsEntry=Object.values(manifest).find(entry=>entry.isDynamicEntry && (entry.src==='src/site/Docs.vue'||entry.name==='Docs'))
if(!docsEntry)throw new Error('找不到文档路由入口：'+JSON.stringify(Object.entries(manifest).filter(([,entry])=>entry.file.startsWith('assets/Docs-'))))
const docsHint=`<link rel="modulepreload" crossorigin href="/${docsEntry.file}">`
const nav=JSON.parse(await readFile('src/docs/data/navigation.json','utf8'))
const paths=['/','/tr']
for(const locale of ['','/tr']){
 paths.push(locale+'/docs',locale+'/changelog',locale+'/sponsors',locale+'/404')
 for(const {slug} of nav)if(slug!=='introduction')paths.push(locale+'/docs/'+slug)
}
for(const path of paths){
 const {markup,teleports,overlays,doc}=await render(path)
 let html=template.replace('<div id="app"></div>',`<div id="app" data-prerender-path="${path}">${markup}</div>`)
 if(overlays)html=html.replace('<div id="liquid-glass-overlays"></div>', '<div id="liquid-glass-overlays">'+overlays+'</div>')
 if(teleports)html=html.replace('</body>',teleports+'</body>')
 if(doc){
  html=html.replace('</head>',docsHint+'</head>')
  const data=JSON.stringify(doc).replace(/</g,'\\u003c')
  html=html.replace('</body>',`<script type="application/json" id="initial-vue-doc">${data}</script></body>`)
 }
 if(path==='/tr'||path.startsWith('/tr/'))html=html.replace('<html lang="en">','<html lang="tr">')
 const out=path==='/'?'dist/index.html':path==='/tr'?'dist/tr/index.html':`dist${path}.html`
 await mkdir(dirname(out),{recursive:true})
 await writeFile(out,html)
}
console.log('Prerendered '+paths.length+' localized pages')
