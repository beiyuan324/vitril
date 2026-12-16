import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

// DOM order is not enough: separate flex items can read "46" but display "64".
// Compare glyph positions with the browser's layout of one intact Intl string.
function inspect() {
 const visual = el => {
  const chars = []
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
   const node = walker.currentNode
   let offset = 0
   for (const char of node.data) {
    const range = document.createRange()
    range.setStart(node, offset)
    offset += char.length
    range.setEnd(node, offset)
    const box = range.getBoundingClientRect()
    if (box.width && !/\p{Cf}/u.test(char)) chars.push({char, x:box.x + box.width / 2})
   }
  }
  return chars.sort((a,b) => a.x - b.x).map(({char}) => char).join('')
 }
 const output = document.querySelector('#counter[data-vitril-counter]')
 const native = document.querySelector('#native')
 return {
  actual:visual(output), expected:visual(native), label:native.textContent,
  width:output.getBoundingClientRect().width, nativeWidth:native.getBoundingClientRect().width,
 }
}

await checkComponentPage('scripts/fixtures/counter-format.mjs', async page => {
 const client = await page.context().newCDPSession(page)
 await client.send('Accessibility.enable')
 const holder = page.locator('#holder')
 const set = data => page.evaluate(data => window.setCounter(data), data)
 const check = async dir => {
  const state = await page.evaluate(inspect)
  const context = dir + ' ' + state.label
  assert.equal(state.actual, state.expected, context)
  assert.ok(Math.abs(state.width - state.nativeWidth) < 2, 'No broken joins: ' + context)
  const {nodes} = await client.send('Accessibility.getFullAXTree')
  const labels = nodes.filter(n => !n.ignored && n.role?.value === 'StaticText').map(n => n.name.value)
  assert.deepEqual(labels, [state.label], context)
 }
 for (const [locales, value, format={}] of [
  ['en-US',46], ['en-US',100], ['de-DE',-12345.67,{style:'currency',currency:'EUR'}],
  ['en-US',-.1234,{style:'percent',maximumFractionDigits:2}],
  ['ar-EG',-12345.67,{style:'currency',currency:'EGP'}],
  ['ar-EG-u-nu-latn',-12345.67,{style:'currency',currency:'EGP'}],
  ['ar-EG',12345.67,{style:'unit',unit:'kilometer',unitDisplay:'long'}],
  ['he-IL',-12345.67,{style:'currency',currency:'ILS'}], ['bn-BD',12345.67],
  ['en-US',12345678.91],
 ]) {
  await set({locales, value, format})
  for (const dir of ['ltr','rtl','css','restore']) {
   await holder.evaluate((el,dir) => {
    el.dir = dir === 'rtl' ? 'rtl' : 'ltr'
    el.style.direction = dir === 'css' ? 'rtl' : ''
   }, dir)
   await check(locales + ' ' + dir)
  }
 }
 await set({value:46})
 await page.emulateMedia({reducedMotion:'no-preference'})
 // Pause a real transition as it starts, so the motion preference change
 // cancels the active effect even if the test client is descheduled.
 await page.evaluate(async () => {
  await window.setCounter({value:79})
  const [motion]=document.querySelector('#counter').getAnimations()
  if(!motion)throw Error('A visible change should animate')
  motion.pause()
 })
 await holder.evaluate(el => { el.dir = 'rtl' })
 await check('HTML direction changed during a transition')
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.waitForFunction(() => !document.querySelector('#counter').getAnimations().length)
 await check('transition interrupted by reduced motion')
 await page.emulateMedia({reducedMotion:'no-preference'})
 await set({value:-1402.57})
 await check('motion enabled, RTL parent')
 await holder.evaluate(el => { el.dir = 'ltr'; el.style.direction = 'rtl' })
 await set({value:-17.02})
 await check('motion enabled, CSS RTL')
 await holder.evaluate(el => { el.style.direction = '' })
 await set({value:-17.34, locales:'ar-EG-u-nu-latn', format:{style:'currency', currency:'EGP'}})
 await check('mixed direction')
 await set({value:63, locales:'en-US', format:{}})
 await check('return to plain numeric formatting')
 await client.detach()
 assert.equal(await page.locator('#counter[aria-live],#counter [aria-live]').count(), 0)
 console.log('PASS: counter digits, signs, currencies, joined units, dynamic HTML/CSS direction and one accessible value')
}, {viewport:{width:1000,height:640}})
