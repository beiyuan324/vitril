// Against a production build. Simulate sparse frames with a clock, not a
// larger wall-clock timeout; this tests motion progression, not actual FPS.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,logLevel:'error',build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({viewport:{width:1180,height:900},reducedMotion:'no-preference'})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.setDefaultTimeout(8500)
 await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
 await page.goto(origin+'/demo')
 await page.locator('#app[data-vue-ready=true]').waitFor()
 const search=page.locator('.liquid-search'),field=search.getByRole('combobox',{name:'联想搜索'})
 await field.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await page.evaluate(()=>document.fonts.ready.then(()=>null))
 // Hold wall time while the driver sends pauseAt, even if it stalls
 // longer than the two-second lead. Then Date follows the manual ticks.
 const start=new Date('2026-01-01T12:00:00Z')
 const paused=new Date(start.getTime()+2000)
 await page.clock.install({time:start})
 await page.clock.setFixedTime(start)
 await page.clock.pauseAt(paused)
 await page.clock.setSystemTime(paused)
 const run=ms=>page.clock.runFor(ms)
 const read=()=>search.evaluate(root=>{
  const host=root.querySelector('[data-glass-host]'),input=root.querySelector('input')
  const body=root.querySelector('[role=listbox]')?.parentElement
  const rows=Array.from(root.querySelectorAll('[role=option]'))
  const active=rows.findIndex(row=>row.id===input.getAttribute('aria-activedescendant'))
  const target=48+(body?.offsetHeight??0)
  return {height:parseFloat(host.style.height),target,active,
   settled:host.style.height===target+'px'&&body?.parentElement.style.height===host.style.height,
   state:[input===document.activeElement,input.value,input.getAttribute('aria-expanded'),rows.length]}
 })
 const expanded=[true,' ','true',8]
 await field.press('Space')
 await run(1500)
 const full=await read()
 assert.deepEqual(full.state,expanded)
 assert(full.settled)
 await field.press('Escape')
 await run(100)
 const partial=await read()
 assert(partial.height<full.height&&partial.height>48,'normal motion must not snap shut')
 await field.press('Space')
 await run(1700)
 assert.deepEqual(await read(),full,'reversing a close must recover the same list')

 // Clear a selected category, then reopen rather than remounting the field.
 for(const name of ['人物','地点']){
  await page.keyboard.press('Tab')
  await search.getByRole('button',{name,exact:true}).and(page.locator(':focus')).waitFor()
 }
 await page.keyboard.press('Enter')
 await field.press('Escape')
 await run(120)
 assert.deepEqual((await read()).state,[true,'','true',3])
 await field.press('Backspace')
 await run(1900)
 assert.deepEqual((await read()).state,[true,'','false',0])
 await field.press('Space')
 let last=48
 for(let n=0;n<28;n++){
  await page.clock.fastForward(300)
  const view=await read()
  assert.deepEqual(view.state,expanded)
  assert(view.height>=last&&view.height-last<=(full.height-48)/4,'sparse motion jumped or reversed')
  last=view.height
 }
 assert.deepEqual(await read(),full,'outer shell and clip must both settle by 8.4s')
 await field.press('End')
 assert.equal((await read()).active,7)
 await field.press('Home')
 assert.equal((await read()).active,0)
 await page.emulateMedia({reducedMotion:'reduce'})
 await field.press('Escape')
 assert.equal((await read()).height,48)
 await field.press('Space')
 assert.deepEqual(await read(),full)
 assert.deepEqual(errors,[])
 console.log('PASS: search reversal, layer clear, bounded sparse motion, keyboard selection and reduced motion')
}finally{await browser?.close();await server.close()}
