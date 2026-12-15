// Test the built field and its clear button with actual keyboard transfers.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const colorScheme of ['light','dark'])for(const width of [320,1280]){
  const page=await browser.newPage({viewport:{width,height:760},colorScheme,reducedMotion:'reduce'})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  for(const path of ['/demo',colorScheme==='dark'?'/tr/docs/input':'/docs/input']){
   await page.goto(origin+path,{waitUntil:'networkidle'})
   const field=page.getByRole('textbox',{name:path==='/demo'?'项目标题':'Website',exact:true}).first()
   const host=field.locator('..')
   const clear=host.getByRole('button',{name:'Clear',exact:true})
   const size=()=>host.evaluate(el=>[el.offsetWidth,el.offsetHeight])
   const ring=target=>target.evaluate(el=>{
    const s=getComputedStyle(el)
    return s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2&&s.outlineColor!=='transparent'
   })
   const visible=target=>target.evaluate(el=>el.matches(':focus-visible'))
   await field.waitFor()
   for(const forcedColors of ['none','active']){
    const id=[path,width,colorScheme,forcedColors].join(' ')+': '
    await page.emulateMedia({colorScheme,forcedColors})
    const before=await size()
    await field.press('Shift+Tab')
    await page.keyboard.press('Tab')
    assert(await visible(field)&&await ring(host),id+'missing keyboard outline on field')
    await field.fill('Liquid Glass')
    await page.keyboard.press('Tab')
    assert(await visible(clear)&&await ring(clear),id+'missing keyboard outline on clear')
    assert(!await ring(host),id+'field outline stayed on behind clear')
    await page.keyboard.press('Enter')
    assert.equal(await field.inputValue(),'')
    assert(await visible(field)&&await ring(host),id+'clear did not restore the field outline')
    await page.keyboard.press('Shift+Tab')
    assert(!await ring(host),id+'field outline survived blur')
    assert.deepEqual(await size(),before,id+'focus changed layout')
   }
  }
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: 320/1280, light/dark and forced colors: Demo + docs field, clear, focus return, blur and unchanged size')
}finally{await browser?.close();await server.close()}
