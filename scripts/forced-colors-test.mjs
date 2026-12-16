// Production CSS profile, Chromium's emulated system palettes. Run after build.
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
  const id=colorScheme+' '+width+': '
  const page=await browser.newPage({viewport:{width,height:760},deviceScaleFactor:1,colorScheme,forcedColors:'none',reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const go=async path=>{
   await page.goto(origin+path,{waitUntil:'networkidle'})
   await page.locator('#app[data-vue-ready=true]').waitFor()
   await page.evaluate(()=>document.fonts.ready)
   assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme)
  }
  const focus=async(target,name,host=false)=>{
   await target.press('Shift+Tab')
   await page.keyboard.press('Tab')
   await assertFocus(target,name,host)
  }
  const assertFocus=async(target,name,host)=>{
   const result=await target.evaluate((el,outer)=>{
    const s=getComputedStyle(outer?el.parentElement:el)
    return [el.matches(':focus-visible'),s.outlineStyle,parseFloat(s.outlineWidth)]
   },host)
   assert.deepEqual(result,[true,'solid',2],id+name+' has no keyboard outline: '+result.join(' '))
  }
  await page.emulateMedia({forcedColors:'active'})
  await go(colorScheme==='dark'?'/tr/docs/button':'/docs/button')
  const tabs=page.locator('main [role=tablist]').first()
  const selected=tabs.getByRole('tab',{selected:true})
  const underlined=el=>getComputedStyle(el).textDecorationLine.includes('underline')
  await focus(selected,'preview')
  assert(await selected.evaluate(underlined))
  await page.keyboard.press('End')
  await assertFocus(selected,'code')
  assert(await selected.evaluate(underlined))
  assert(!await tabs.getByRole('tab',{selected:false}).evaluate(underlined))
  await page.emulateMedia({forcedColors:'none'})
  assert(!await selected.evaluate(underlined),id+'forced marker leaked into normal mode')
  assert(await selected.evaluate(el=>getComputedStyle(el).boxShadow!=='none'),id+'normal code ring')
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: forced colors, 320/1280 light/dark: keyboard focus and selected docs tabs')
}finally{await browser?.close();await server.close()}
