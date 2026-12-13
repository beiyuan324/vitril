import { readFileSync,writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const dir=resolve('dist-offline')
const page=resolve(dir,'demo-offline.html')
let html=readFileSync(page,'utf8')
html=html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,(_,src)=>{
 const js=readFileSync(resolve(dir,src),'utf8')
 return '<script type="module">'+js.replace(/<\/script/gi,'<\\/script')+'</script>'
})
html=html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,(_,src)=>'<style>'+readFileSync(resolve(dir,src),'utf8').replace(/<\/style/gi,'<\\/style')+'</style>')
const dest=resolve('../Liquid-Glass-Vue-Demo.html')
writeFileSync(dest,html)
console.log(`Offline demo generated (${Buffer.byteLength(html)} bytes).`)
