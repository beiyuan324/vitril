import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
const root=resolve(process.argv[2])
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'}
createServer((req,res)=>{
 let pathname='/'
 try{pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname)}catch{res.writeHead(400).end();return}
 const file=resolve(root,'.'+pathname)
 if(file!==root&&!file.startsWith(root+sep)){res.writeHead(403).end();return}
 const route=[file, file+'.html', resolve(file,'index.html')].find(p=>existsSync(p)&&statSync(p).isFile())
 if(!route){res.writeHead(404).end();return}
 res.setHeader('Content-Type',mime[extname(route)]??'application/octet-stream')
 res.setHeader('Content-Length',statSync(route).size)
 createReadStream(route).pipe(res)
}).listen(4187,'127.0.0.1')
