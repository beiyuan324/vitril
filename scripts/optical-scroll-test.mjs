// Optional optical-only consumer. Intentionally separate from the CSS /demo.
import assert from 'node:assert/strict'
import { checkComponentPage } from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/optical-scroll.mjs', async page => {
 const unrelatedScroll = async () => page.evaluate(async () => {
  const next = () => new Promise(resolve => requestAnimationFrame(resolve))
  await document.fonts.ready
  for (let i = 0; i < 4; i++) await next()
  const box = document.querySelector('#independent')
  const original = HTMLCanvasElement.prototype.getBoundingClientRect
  let reads = 0, events = 0
  const tick = () => { events++ }
  box.addEventListener('scroll', tick)
  HTMLCanvasElement.prototype.getBoundingClientRect = function() {
   if (this.closest('[data-probe]')) reads++
   return original.call(this)
  }
  try {
   for (let i = 0; i < 8; i++) { box.scrollTop += 16; await next() }
   await next()
   return { reads, events }
  } finally {
   HTMLCanvasElement.prototype.getBoundingClientRect = original
   box.removeEventListener('scroll', tick)
  }
 })
 const checkHidden = async () => {
  assert.equal(await page.locator('[data-probe]').count(), 30)
  assert.ok(await page.evaluate(() => document.querySelector('#deck').getBoundingClientRect().top > innerHeight))
  const { reads, events } = await unrelatedScroll()
  assert.ok(events > 0, 'missing real nested scroll events')
  assert.equal(reads, 0, 'offscreen glass canvases measured during unrelated scroll')
 }
 const checkVisibleScroll = async index => {
  // A one-pixel scroll keeps the same cards visible. They still need a new backdrop.
  const repainted = await page.evaluate(async i => {
   const next = () => new Promise(resolve => requestAnimationFrame(resolve))
   for (let n = 0; n < 4; n++) await next()
   const ctx = document.querySelector('[data-probe="' + i + '"] canvas').getContext('2d')
   const draw = ctx.drawImage
   let painted = false
   ctx.drawImage = function(...args) { painted = true; return draw.apply(this, args) }
   try {
    document.querySelector('#deck').scrollTop++
    for (let n = 0; n < 4; n++) await next()
    return painted
   } finally { ctx.drawImage = draw }
  }, index)
  assert.ok(repainted, 'visible glass did not repaint during nested scroll')
 }
 await checkHidden()
 const reveal = () => page.evaluate(() => document.querySelector('#deck').scrollIntoView({block:'center', behavior:'instant'}))
 await reveal()
 // A non-WebGL fallback must not be mistaken for an optimization.
 await page.waitForFunction(() => !!document.querySelector('[data-probe="0"][data-glass-ready] canvas'))
 const width = await page.locator('[data-probe="0"] canvas').first().evaluate(el => el.width)
 await page.evaluate(() => { document.querySelector('#deck').style.width = '166px' })
 await page.waitForFunction(w => {
  const canvas = document.querySelector('[data-probe="0"] canvas')
  return canvas.width > 0 && canvas.width < w
 }, width)
 await checkVisibleScroll(0)
 await page.evaluate(() => scrollTo({top:0, behavior:'instant'}))
 await checkHidden()
 await page.evaluate(() => { document.querySelector('#deck').scrollTop = 660 })
 await reveal()
 await page.waitForFunction(() => !!document.querySelector('[data-probe="10"][data-glass-ready] canvas'))
 await checkVisibleScroll(10)
}, {viewport:{width:393,height:650}})
console.log('optical scroll: hidden cards skip unrelated measurements; reveal, resize and re-entry passed')
