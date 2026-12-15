import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

// Keep actual timers running, but choose wall times with known minute
// boundaries so the check never has to guess when the next minute starts.
const server = await preview({ configFile: false, logLevel: 'error',
 preview: { host: '127.0.0.1', port: 4389, strictPort: true } })
let browser
try {
 browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args: packaged.args })
 const page = await browser.newPage({ viewport: { width: 393, height: 650 }, isMobile: true, hasTouch: true,
  locale: 'en-GB', timezoneId: 'UTC', reducedMotion: 'no-preference' })
 const errors = []
 page.on('pageerror', error => errors.push(error.message))
 const setTime = t => page.clock.setFixedTime('2026-01-01T' + t + 'Z')
 await setTime('10:22:56.400')
 await page.addInitScript(() => {
  // Track only the slide's cadence, the old second clock and the chosen
  // minute delays. Never keep the application's callbacks after disposal.
  const pending = new Map()
  for (const type of ['Interval', 'Timeout']) {
   const schedule = window['set' + type], cancel = window['clear' + type]
   window['set' + type] = function (callback, delay, ...args) {
    const watched = type === 'Interval' ? [1000, 4200] : [3600, 50000, 60000]
    if (!watched.includes(delay)) return schedule.call(this, callback, delay, ...args)
    const id = schedule.call(this, function (...values) {
     if (type === 'Timeout') pending.delete(id)
     return callback.apply(this, values)
    }, delay, ...args)
    pending.set(id, delay)
    return id
   }
   window['clear' + type] = function (id) { pending.delete(id); return cancel.call(this, id) }
  }
  window.slideJobs = () => [...pending.values()].sort((a, b) => a - b).join(',')
 })
 const expectJobs = async (...delays) => {
  await page.waitForFunction(expected => window.slideJobs() === expected, delays.join(','), { timeout: 3000 })
   .catch(async error => { throw Error('Expected [' + delays + '], saw [' + await page.evaluate(() => window.slideJobs()) + ']', { cause: error }) })
 }
 const center = locator => locator.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }))
 const hero = page.getByRole('slider', { name: 'Slide to stop' })
 const compact = page.getByRole('slider', { name: 'Send' })
 const clock = page.locator('section:has([aria-label="Slide to stop"]) p.tabular-nums')
 const checkTime = text => clock.filter({ hasText: text }).waitFor({ timeout: 6500 })
 const hide = hidden => page.evaluate(hidden => {
  // Only this signal is simulated: scrolling and tab changes use the real UI.
  if (hidden) Object.defineProperty(document, 'hidden', { value: true, configurable: true })
  else delete document.hidden
  document.dispatchEvent(new Event('visibilitychange'))
 }, hidden)
 await page.goto('http://127.0.0.1:4389/docs/slide-to-confirm')
 await page.locator('#app[data-vue-ready=true]').waitFor()
 await compact.waitFor()
 await page.evaluate(() => document.fonts.ready.then(() => null))
 await center(hero)
 await checkTime('10:22')
 await expectJobs(3600, 4200)
 await setTime('10:23:00')
 await checkTime('10:23')
 await expectJobs(4200, 60000)
 await hide(true)
 await expectJobs()
 await setTime('11:42:10')
 await hide(false)
 await checkTime('11:42')
 await expectJobs(4200, 50000)
 await page.getByRole('tab', { name: 'Code', exact: true }).first().evaluate(el => el.click())
 await hero.waitFor({ state: 'hidden' })
 await expectJobs()
 await page.getByRole('tab', { name: 'Preview', exact: true }).first().evaluate(el => el.click())
 await center(hero)
 await expectJobs(4200, 50000)
 await hero.press('ArrowRight')
 await expectJobs(50000)
 await hero.press('Home')
 await center(compact)
 await expectJobs(4200)
 await page.emulateMedia({ reducedMotion: 'reduce' })
 await expectJobs()
 await page.emulateMedia({ reducedMotion: 'no-preference' })
 await expectJobs(4200)
 await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }))
 await expectJobs()
 await center(hero)
 await expectJobs(50000) // Interacted controls must not restart their hint.
 await page.locator('footer a[href="/sponsors"]').evaluate(el => el.click())
 await hero.waitFor({ state: 'detached' })
 await expectJobs()
 await hide(true)
 await hide(false)
 await expectJobs()
 assert.deepEqual(errors, [])
 console.log('PASS: slide hint and minute clock follow visibility, interaction, motion settings and route disposal.')
} finally {
 await browser?.close()
 await server.close()
}
