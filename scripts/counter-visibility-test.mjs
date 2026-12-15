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
  window.reels = [document.querySelector('#core .t-reel'), document.querySelector('#forms .t-reel')]
  window.rolled = [false, false]
  reels.forEach((reel,i) => new MutationObserver(records => {
   if (records.some(({target}) => target.style.transform && target.style.transform !== 'none')) rolled[i] = true
  }).observe(reel, {subtree:true, attributes:true, attributeFilter:['style']}))
 })
 const frames = () => page.evaluate(async () => {
  for (let i=0; i<6; i++) await new Promise(resolve => requestAnimationFrame(resolve))
 })
 const place = async (anchor, expected) => {
  await slider.evaluate((el,anchor) => {
   const target = anchor === 'above' ? reels[0] : anchor === 'below' ? document.querySelector('#layers') : el
   scrollTo({top:scrollY + target.getBoundingClientRect().top - (anchor === 'slider' ? 200 : 120),behavior:'instant'})
  },anchor)
  await frames()
  assert.deepEqual(await page.evaluate(() => reels.map(el => {
   const r = el.getBoundingClientRect()
   return r.top < innerHeight && r.bottom > 0
  })),expected)
 }
 const atRest = async (index, value) => {
  assert.equal(await page.evaluate(i => [...reels[i].querySelectorAll('.t-reel-digit')]
   .filter(el => el.style.opacity === '1' && el.style.transform === 'none').map(el => el.textContent).join(''),index),value)
 }
 const press = async (key, value, expectedRoll) => {
  await page.evaluate(() => { rolled.fill(false) })
  await page.keyboard.press(key)
  await frames()
  assert.equal(await slider.getAttribute('aria-valuenow'), value)
  assert.deepEqual(await page.evaluate(() => reels.map(el => el.nextElementSibling.textContent)),[value,value])
  assert.deepEqual(await page.evaluate(() => rolled), expectedRoll, 'only visible, motion-enabled counters should roll')
  for (const i of [0,1]) if (!expectedRoll[i]) await atRest(i,value)
 }
 await place('slider',[false,true])
 await press('PageUp','56',[false,true])
 await press('End','100',[false,true])
 await place('below',[false,false]) // Leave the viewport in mid-animation.
 await atRest(1,'100')
 await press('ArrowLeft','99',[false,false])
 await page.setViewportSize({width:1280,height:850})
 await frames()
 await place('above',[true,true])
 await atRest(0,'99')
 await atRest(1,'99')
 await press('PageDown','89',[true,true])
 await page.emulateMedia({reducedMotion:'reduce'})
 await frames()
 await atRest(0,'89')
 await atRest(1,'89')
 await press('ArrowLeft','88',[false,false])
 await page.emulateMedia({reducedMotion:'no-preference'})
 await press('PageUp','98',[true,true])
 assert.deepEqual(errors,[])
 console.log('PASS: offscreen counter sync, digit count, mid-roll exit, visibility and reduced-motion changes')
} finally { await browser?.close(); await server.close() }
