// Run against npm run build. Keep keyboard focus on a third control so its
// focus ring cannot be mistaken for a change to the selected filter.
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
 for(const [width,prefix,colorScheme,forcedColors] of [
  [320,'/tr','dark','active'],[393,'','light','active'],[320,'','light','none'],[393,'/tr','dark','none']
 ]){
  const label=[width,prefix||'en',colorScheme,forcedColors].join(' ')
  const page=await browser.newPage({viewport:{width,height:720},colorScheme,forcedColors,reducedMotion:'reduce'})
  page.setDefaultTimeout(6500)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const session=await page.context().newCDPSession(page)
  await session.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
  await page.goto(origin+prefix+'/changelog')
  const filters=page.locator('#app[data-vue-ready=true] main button[aria-pressed]')
  const group=filters.first().locator('..')
  await group.waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  await group.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  const sample=async()=>{
   await page.keyboard.press('Tab')
   await filters.nth(2).and(page.locator(':focus-visible')).waitFor()
   const pixels=await group.screenshot({animations:'disabled'})
   const rows=await filters.evaluateAll(nodes=>nodes.map(el=>{
    const r=el.getBoundingClientRect(),g=el.parentElement.getBoundingClientRect()
    return {pressed:el.getAttribute('aria-pressed')==='true',marked:getComputedStyle(el).textDecorationLine.includes('underline'),
     box:[r.left-g.left,r.top-g.top,r.width,r.height]}
   }))
   return {pixels,rows}
  }
  await filters.nth(1).focus()
  const all=await sample()
  await filters.nth(1).press('Enter')
  const selected=await sample()
  const kinds=await page.locator('main li small').allTextContents()
  assert(kinds.length>0&&kinds.every(k=>k.trim()==='new'),label+' filter result')
  assert.deepEqual(selected.rows.map(r=>r.box),all.rows.map(r=>r.box),label+' filter geometry changed')
  assert(!all.pixels.equals(selected.pixels),label+' filters look identical after changing selection')
  for(const [index,state] of [all,selected].entries()){
   const expected=state.rows.map((_,i)=>i===index)
   assert.deepEqual(state.rows.map(r=>r.pressed),expected,label+' pressed state')
   assert.deepEqual(state.rows.map(r=>r.marked),expected,label+' non-color marker')
  }
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: EN/TR release selection stays distinct from keyboard focus at 320/393px and doubled fonts in light, dark and forced colors')
}finally{await browser?.close();await server.close()}
