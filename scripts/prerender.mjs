import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {render} from '../.ssr/entry-server.js'
const template=await readFile('dist/index.html','utf8')
await Promise.all(['/','/tr'].map(async path=>{
 const markup=await render(path)
 const html=template.replace('<div id="app"></div>',`<div id="app" data-prerender-path="${path}">${markup}</div>`)
 const out=path==='/'?'dist/index.html':'dist/tr/index.html'
 if(path==='/tr')await mkdir('dist/tr',{recursive:true})
 await writeFile(out, path==='/tr' ? html.replace('<html lang="en">','<html lang="tr">') : html)
}))
