// Real CSS Demo: the brightness slider updates both its header and the example higher up.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server = await preview({configFile:false, logLevel:'error', preview:{host:'127.0.0.1',port:4392,strictPort:true}})
let browser
try {
 browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args:packaged.args})
 const page = await browser.newPage({viewport:{width:393,height:650}, reducedMotion:'no-preference'})
 const errors = []
 page.on('pageerror', e => errors.push(e.message))
 await page.route('**/*', r => r.request().url().startsWith('http://127.0.0.1:4392/') ? r.continue() : r.abort())
 await page.goto('http://127.0.0.1:4392/demo')
 await page.locator('#app[data-vue-ready=true]').waitFor()
 const slider = page.getByRole('slider', {name:'亮度'})
 await slider.evaluate(async el => {
  await document.fonts.ready
  el.focus({preventScroll:true})
  window.counters = ['#core','#forms'].map(id=>document.querySelector(id+' [data-vitril-counter]'))
  window.moved = [false, false]
  window.idleAfter = 0
  counters.forEach((counter,i) => new MutationObserver(() => {
   for(const motion of counter.getAnimations()){
    moved[i]=true
    idleAfter=Math.max(idleAfter,performance.now()+motion.effect.getComputedTiming().duration)
    // Ensure that leaving the viewport and changing reduced motion really
    // cancel a live effect, not an animation that ended during the test.
    if(window.freeze)motion.pause()
   }
  }).observe(counter, {subtree:true, characterData:true, childList:true}))
 })
 const frames = () => page.evaluate(async () => {
  for (let i=0; i<6; i++) await new Promise(resolve => requestAnimationFrame(resolve))
 })
 const place = async (anchor, expected) => {
  await slider.evaluate((el,anchor) => {
   const target = anchor === 'above' ? counters[0] : anchor === 'below' ? document.querySelector('#layers') : el
   scrollTo({top:scrollY + target.getBoundingClientRect().top - (anchor === 'slider' ? 200 : 120),behavior:'instant'})
  },anchor)
  await frames()
  assert.deepEqual(await page.evaluate(() => counters.map(el => {
   const r = el.getBoundingClientRect()
   return r.top < innerHeight && r.bottom > 0
  })),expected)
 }
 const atRest = async (index, value) => {
  assert.deepEqual(await page.evaluate(i => [counters[i].textContent,counters[i].getAnimations().length],index),[value,0])
 }
 const press = async (key, value, expectedMotion, freeze=false) => {
  // Separate discrete key presses from the fast-update path, which
  // intentionally cancels successive animations within a single duration.
  await page.waitForFunction(()=>performance.now()>idleAfter)
  await page.evaluate(hold => { moved.fill(false); window.freeze=hold },freeze)
  await page.keyboard.press(key)
  await frames()
  assert.equal(await slider.getAttribute('aria-valuenow'), value)
  assert.deepEqual(await page.evaluate(() => counters.map(el => el.textContent)),[value,value])
  assert.deepEqual(await page.evaluate(() => moved), expectedMotion, 'only visible, motion-enabled counters should animate')
  for (const i of [0,1]) if (!expectedMotion[i]) await atRest(i,value)
 }
 await place('slider',[false,true])
 await press('PageUp','56',[false,true])
 await press('End','100',[false,true],true)
 assert.equal(await page.evaluate(()=>counters[1].getAnimations()[0]?.playState),'paused')
 await place('below',[false,false]) // Leave the viewport in mid-animation.
 await atRest(1,'100')
 await press('ArrowLeft','99',[false,false])
 await page.setViewportSize({width:1280,height:850})
 await frames()
 await place('above',[true,true])
 await atRest(0,'99')
 await atRest(1,'99')
 await press('PageDown','89',[true,true],true)
 assert.ok(await page.evaluate(()=>counters.every(el=>el.getAnimations()[0]?.playState==='paused')))
 await page.emulateMedia({reducedMotion:'reduce'})
 await frames()
 await atRest(0,'89')
 await atRest(1,'89')
 await press('ArrowLeft','88',[false,false])
 await page.emulateMedia({reducedMotion:'no-preference'})
 await press('PageUp','98',[true,true])
 assert.deepEqual(errors,[])
 console.log('PASS: offscreen counter sync, digit count, mid-transition exit, visibility and reduced-motion changes')
} finally { await browser?.close(); await server.close() }
