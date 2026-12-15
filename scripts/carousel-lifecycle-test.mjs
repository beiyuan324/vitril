import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

// Use the production carousel, not a fixture. Count its 5s rotation interval
// without shortening it or retaining callbacks after they have been cancelled.
const server = await preview({ configFile: false, logLevel: 'error',
 preview: { host: '127.0.0.1', port: 4389, strictPort: true } })
let browser
try {
 browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args: packaged.args })
 const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' })
 const errors = []
 page.on('pageerror', error => errors.push(error.message))
 page.setDefaultTimeout(8000)
 await page.addInitScript(() => {
  const active = new Set()
  let peak = 0
  const schedule = window.setInterval, cancel = window.clearInterval
  window.setInterval = function (callback, ms, ...args) {
   const id = schedule.call(this, callback, ms, ...args)
   if (ms === 5000) active.add(id)
   peak = Math.max(peak, active.size)
   return id
  }
  window.clearInterval = function (id) { active.delete(id); return cancel.call(this, id) }
  window.rotation = () => ({ active: active.size, peak })
 })
 await page.goto('http://127.0.0.1:4389/demo')
 await page.locator('#app[data-vue-ready=true]').waitFor()
 const carousel = page.locator('[aria-roledescription=carousel]')
 const start = carousel.getByRole('button', { name: 'Start slide rotation' })
 const pause = carousel.getByRole('button', { name: 'Pause slide rotation' })
 // A real mouse over the button intentionally holds rotation. Keep the
 // pointer outside the carousel to isolate the scheduler from hover.
 await page.mouse.move(0, 0)
 const click = button => button.evaluate(el => el.click())
 const expectTimers = async (count, message) => {
  await page.waitForFunction(n => window.rotation().active === n, count, { timeout: 3500 })
   .catch(async error => { throw Error(message + ': ' + JSON.stringify(await page.evaluate(() => window.rotation())), { cause: error }) })
 }
 const reveal = async () => {
  await carousel.scrollIntoViewIfNeeded()
  await expectTimers(1, 'A visible playing carousel should own one timer')
 }
 await carousel.scrollIntoViewIfNeeded()
 await click(start)
 await reveal()
 const selection = carousel.locator('[role=radio][aria-checked=true]')
 const initial = await selection.getAttribute('aria-label')
 await page.waitForFunction(label => document.querySelector('[aria-roledescription=carousel] [role=radio][aria-checked=true]')
  ?.getAttribute('aria-label') !== label, initial)
 assert.notEqual(await selection.getAttribute('aria-label'), initial)
 await page.emulateMedia({ reducedMotion: 'reduce' })
 await expectTimers(0, 'Enabling reduced motion during playback must stop rotation')
 await page.emulateMedia({ reducedMotion: 'no-preference' })
 await expectTimers(1, 'Returning to normal motion should restore requested playback')
 // Playwright keeps headless tabs visible. Exercise the document listener
 // with a simulated signal; viewport exit and route disposal below are real.
 const hidden = value => page.evaluate(value => {
  if (value) Object.defineProperty(document, 'hidden', { value: true, configurable: true })
  else delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'))
 }, value)
 await hidden(true)
 await expectTimers(0, 'Hidden documents must not rotate')
 await hidden(false)
 await reveal()
 await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
 await expectTimers(0, 'A carousel outside the viewport must not rotate')
 await reveal()
 await click(pause)
 await expectTimers(0, 'Pause must stop rotation')
 await page.emulateMedia({ reducedMotion: 'reduce' })
 await page.emulateMedia({ reducedMotion: 'no-preference' })
 await expectTimers(0, 'A paused carousel must not restart on preference changes')
 for (let i = 0; i < 3; i++) {
  await click(start)
  await reveal()
  await page.locator('footer a[href="/sponsors"]').evaluate(link => link.click())
  await carousel.waitFor({ state: 'detached' })
  await expectTimers(0, 'Route exit must clear rotation')
  await page.locator('header a[href="/demo"]').evaluate(link => link.click())
  await start.waitFor({ state: 'attached' })
  await carousel.scrollIntoViewIfNeeded()
  await expectTimers(0, 'New mounts should start paused')
 }
 assert.equal(await page.evaluate(() => window.rotation().peak), 1)
 assert.deepEqual(errors, [])
 console.log('PASS: carousel playback, live motion preference, document and viewport suspension, route disposal.')
} finally {
 await browser?.close()
 await server.close()
}
