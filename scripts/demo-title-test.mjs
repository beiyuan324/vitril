// A headline can fit its box while stranding the last Chinese character.
// Measure the visible rows, not the width of the block or its markup.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {offlineOutput} from './offline-output.mjs'

const offline=process.argv.includes('--offline')
const server=offline?null:await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const url=offline?pathToFileURL(offlineOutput).href:'http://127.0.0.1:'+server.httpServer.address().port+'/demo'
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 for(const size of [16,24,32]){
  const page=await browser.newPage({colorScheme:size===32?'dark':'light',reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  if(offline)await page.context().setOffline(true)
  else await page.route('**/*',r=>r.request().url().startsWith(new URL(url).origin+'/')?r.continue():r.abort())
  const session=await page.context().newCDPSession(page)
  await session.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:Math.round(size*13/16)}})
  await page.goto(url)
  const title=page.getByRole('heading',{name:'液态玻璃实验台',exact:true})
  await title.waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  for(const width of [320,360,393,568,1280]){
   await page.setViewportSize({width,height:width===568?240:820})
   const id=width+'/'+size
   const {rows,clipped,font}=await title.evaluate(el=>{
    const nodes=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
    const range=document.createRange(),rows=[],box=el.closest('header').getBoundingClientRect()
    const before=el.previousElementSibling.getBoundingClientRect(),after=el.nextElementSibling.getBoundingClientRect()
    let top=-Infinity,clipped=false
    while(nodes.nextNode()){
     const node=nodes.currentNode
     for(let i=0;i<node.length;i++){
      range.setStart(node,i);range.setEnd(node,i+1)
      const r=range.getBoundingClientRect()
      if(!r.width||!r.height||r.left<box.left||r.right>box.right||r.top<before.bottom||r.bottom>after.top)clipped=true
      if(r.top-top>1){rows.push('');top=r.top}
      rows[rows.length-1]+=node.data[i]
     }
    }
    return {rows,clipped,font:parseFloat(getComputedStyle(el).fontSize)}
   })
   assert(!clipped&&font>=2.8*size-.01,id+' clipped or scaled down')
   assert.equal(rows.join(''),'液态玻璃实验台',id+' title')
   assert(rows.every(line=>line.length>=2),id+' orphan: '+rows.join('/'))
   assert(rows.every(line=>/^(液态|玻璃|实验台)+$/.test(line)),id+' split words: '+rows.join('/'))
   if((size===16&&width>=360)||width===1280)assert.equal(rows.length,1,id+' unnecessary wrapping')
  }
  await page.close()
 }
 console.log('PASS: Vitril title, 15 width/font combinations, no orphan, clipping or smaller type')
}finally{await browser?.close();await server?.close()}
