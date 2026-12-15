import assert from 'node:assert/strict'
import {build} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

// Exercise public props in an isolated consumer, without changing the demo
// or replacing its production build. No network or artificial app internals.
export async function checkComponentPage(entry,run,options={}){
 const built=await build({
  publicDir:false, logLevel:'error', define:{'process.env.NODE_ENV':JSON.stringify('production')},
  build:{write:false,lib:{entry,name:'Fixture',formats:['iife']}},
 })
 const out=[built].flat().flatMap(bundle=>bundle.output)
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 try{
  const page=await browser.newPage({viewport:{width:393,height:852},reducedMotion:'reduce',...options})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  await page.route('**/*',route=>route.abort())
  await page.setContent('<!doctype html><html data-glass-profile="performance"><body><div id="fixture"></div></body></html>')
  for(const file of out)if(file.type==='asset'&&file.fileName.endsWith('.css'))await page.addStyleTag({content:file.source})
  await page.addScriptTag({content:out.find(file=>file.type==='chunk').code})
  await run(page)
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
