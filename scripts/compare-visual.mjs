import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {spawn} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
const vue=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4194','--strictPort'],{stdio:'inherit'})
const react=spawn(process.execPath,['scripts/serve-reference.mjs','../liquid-glass-react/.output/public'],{stdio:'inherit'})
const origins=[['vue','http://127.0.0.1:4194'],['react','http://127.0.0.1:4187']]
let browser
try{
 for(const [,origin] of origins){
  for(let i=0;i<75;i++){try{if((await fetch(origin)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 }
 await mkdir('.visual',{recursive:true})
 browser=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args})
 for(const [label,url] of origins){
  const p=await browser.newPage({viewport:{width:1100,height:720},reducedMotion:'reduce',colorScheme:'light'})
  for(const [slug,name] of [['/','home'],['/docs/accordion','accordion']]){
   await p.goto(url+slug,{waitUntil:'domcontentloaded',timeout:16000})
   await p.locator('h1').first().waitFor({timeout:7000})
   await p.screenshot({path:'.visual/'+label+'-'+name+'.png',animations:'disabled',timeout:15000})
  }
  await p.close()
 }
 console.log('Saved local reference screenshots for comparison; nothing published')
}finally{await browser?.close();vue.kill();react.kill()}
