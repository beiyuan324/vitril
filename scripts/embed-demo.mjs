import {offlineOutput} from './offline-output.mjs'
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
const notices=readFileSync('THIRD_PARTY_NOTICES.txt','utf8')+'\n\n'+readFileSync('scripts/reka-bridge-notices.txt','utf8')
html=html.replace('</body>',()=>'<script type="text/plain" id="third-party-notices">'+notices.replace(/<\/script/gi,'<\\/script')+'</script></body>')
writeFileSync(offlineOutput,html)
console.log(`Offline demo generated (${Buffer.byteLength(html)} bytes).`)
