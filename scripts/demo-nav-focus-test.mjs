// A tall wrapped chapter bar can hide a keyboard-focused control without
// hiding it from the accessibility tree. Hit-test before any driver scrolling.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {pathToFileURL} from 'node:url'
import {offlineOutput} from './offline-output.mjs'

const offline=process.argv[2]==='--offline'
const server=offline?null:await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const url=offline?pathToFileURL(offlineOutput).href:'http://127.0.0.1:'+server.httpServer.address().port+'/demo'
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const [width,height,size,forcedColors,colorScheme] of [
  [393,783,32,'none','dark'],[320,321,32,'active','dark'],[393,321,32,'active','light'],
  [415,852,32,'none','dark'],[416,852,32,'none','light'],[320,748,16,'none','light'],
  [568,240,16,'active','dark'],[1280,820,16,'none','dark'],
 ]){
  const label=width+'×'+height+'/'+size
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme,forcedColors,reducedMotion:'reduce'})
  page.setDefaultTimeout(4500)
  page.on('pageerror',e=>errors.push(e.message))
  if(offline)await page.context().setOffline(true)
  else await page.route('**/*',r=>new URL(r.request().url()).origin===new URL(url).origin?r.continue():r.abort())
  const session=await page.context().newCDPSession(page)
  await session.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:Math.round(size*13/16)}})
  await page.goto(url)
  if(!offline)await page.locator('#app[data-vue-ready=true]').waitFor()
  const layers=page.locator('#layers')
  await layers.waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const push=layers.getByRole('button',{name:'显示三条通知'})
  const trigger=layers.getByRole('button',{name:'打开对话框'})
  const pop=layers.getByRole('button',{name:'Popover',exact:true})
  const dialog=page.locator('.glass-vue-dialog')
  const key=k=>page.keyboard.press(k)
  const visible=async target=>{
   await target.and(page.locator(':focus-visible')).waitFor()
   const state=await target.evaluate(async el=>{
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2
    const bar=document.querySelector('main>nav').getBoundingClientRect()
    return {x,y,top:r.top,bar:bar.bottom,hits:[r.top+6,y,r.bottom-6].every(h=>el.contains(document.elementFromPoint(x,h)))}
   })
   assert(state.hits,label+' focused control covered: '+JSON.stringify(state))
   return state
  }
  await push.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await push.press('Shift+Tab')
  for(let i=0;i<8&&!await trigger.evaluate(el=>el===document.activeElement);i++)await key('Shift+Tab')
  await visible(trigger)
  await key('Enter')
  await dialog.locator('[role=combobox]:focus').waitFor()
  await key('Escape');await dialog.waitFor({state:'detached'})
  const {x,y}=await visible(trigger)
  await page.touchscreen.tap(x,y)
  await dialog.getByRole('combobox').waitFor()
  await key('Escape');await dialog.waitFor({state:'detached'})
  await key('Shift+Tab');await visible(pop)
  await key('Tab');await visible(trigger)
  const hits=await page.locator('main>nav a').evaluateAll(links=>links.filter(link=>{
   const r=link.getBoundingClientRect()
   return link.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  }).length)
  assert.equal(hits,4,label+' chapter links')
  assert.equal(await page.locator('[data-glass-toast]').count(),0)
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: Demo chapter bar, keyboard focus, Escape and direct touch across eight viewport/type profiles')
}finally{await browser?.close();await server?.close()}
