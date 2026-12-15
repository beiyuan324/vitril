import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { fingerprintBuild } from './android-build-fingerprint.mjs'

// This probes lifecycle, not cadence: no frame deadlines or heap thresholds.
const origin = 'http://127.0.0.1:4389'
const build = await fingerprintBuild('dist')
const server = await preview({ configFile: false, logLevel: 'error',
 preview: { host: '127.0.0.1', port: 4389, strictPort: true } })
let browser
try {
 browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args: packaged.args })
 for (const mobile of [false, true]) {
  const viewport = mobile ? { width: 393, height: 852 } : { width: 1280, height: 800 }
  const page = await browser.newPage({ viewport, deviceScaleFactor: mobile ? 2 : 1,
   isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.setDefaultTimeout(10000)
  await page.goto(origin + '/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  const region = page.getByRole('region', { name: '渲染压力滚动区' })
  const ribbon = page.locator('[data-showcase-scene] .aurora-ribbon')
  const active = async expected => {
   await page.waitForFunction(enabled => {
    const glow = document.querySelector('[data-showcase-scene] .aurora-ribbon')
    return glow && glow.getAnimations().filter(a => a.playState === 'running').length === (enabled ? 1 : 0)
     && getComputedStyle(glow).willChange === (enabled ? 'transform' : 'auto')
   }, expected)
  }
  const reveal = async () => {
   await region.scrollIntoViewIfNeeded()
   await active(true)
  }
  const hide = async () => {
   await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
   await active(false)
  }
  await active(false)
  await page.getByRole('button', { name: '密度：8', exact: true }).click()
  await reveal()
  await region.getByRole('radio', { name: 'Month' }).click()
  await page.evaluate(async () => {
   const scene = document.querySelector('[data-showcase-scene]')
   const motion = [...document.querySelectorAll('main header button')].find(b => b.innerText.includes('背景动画'))
   const density = scene.querySelector('button[aria-pressed]')
   const cards = () => [...scene.querySelectorAll('[data-scene-card]')]
   const preserved = cards().slice(0, 8)
   for (let i = 0; i < 32; i++) {
    const enabled = i % 2 === 1
    motion.click()
    density.click()
    await new Promise(requestAnimationFrame)
    const tiles = cards()
    if (tiles.length !== (enabled ? 30 : 8) || !preserved.every((tile, i) => tile === tiles[i]))
     throw Error('Missing or remounted stress tiles at transition ' + i)
    if (motion.getAttribute('aria-pressed') !== String(enabled) ||
        scene.querySelector('.aurora-ribbon').classList.contains('aurora-run') !== enabled)
     throw Error('Motion setting and animation diverged at transition ' + i)
   }
  })
  await active(true)
  for (let i = 0; i < 8; i++) {
   await hide()
   await reveal()
  }
  // Playwright keeps headless pages visible when changing tabs. Simulate
  // only the document signal here; the real viewport intersection is unchanged.
  const setHidden = hidden => page.evaluate(hidden => {
   if (hidden) {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true })
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
   } else {
    delete document.hidden
    delete document.visibilityState
   }
   document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
  await setHidden(true)
  await active(false)
  await setHidden(false)
  await active(true)
  await hide()
  await setHidden(true)
  await setHidden(false)
  await active(false)
  await reveal()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await active(false)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await active(true)
  assert.equal(await region.getByRole('radio', { name: 'Month' }).getAttribute('aria-checked'), 'true')
  assert.equal(await region.locator('[data-scene-card]').count(), 30)
  if (mobile) {
   // At short heights we can scroll the glow away while the wrapped
   // toolbar still intersects the screen. Observe the glow, not the row.
   await page.setViewportSize({ width: viewport.width, height: 500 })
   const center = () => ribbon.evaluate(glow => window.scrollBy({
    top: glow.getBoundingClientRect().top - innerHeight / 3, behavior: 'instant',
   }))
   await center()
   await active(true)
   const clipped = await ribbon.evaluate(glow => {
    window.scrollBy({ top: Math.ceil(glow.getBoundingClientRect().bottom + 8), behavior: 'instant' })
    const toolbar = glow.closest('.aurora-clip').parentElement
    return glow.getBoundingClientRect().bottom < 0 && toolbar.getBoundingClientRect().bottom > 0
   })
   assert.equal(clipped, true, 'Only the lower part of the toolbar should still be in view')
   await active(false)
   await page.setViewportSize(viewport)
   await center()
   await active(true)
  }
  const old = await ribbon.elementHandle()
  await page.locator('footer a[href="/sponsors"]').evaluate(link => link.click())
  await ribbon.waitFor({ state: 'detached' })
  assert.equal(await old.evaluate(node => !node.isConnected && !node.getAnimations().length), true,
   'Leaving the demo must retire the ribbon animation')
  await old.dispose()
  await page.locator('header a[href="/demo"]').evaluate(link => link.click())
  await region.waitFor()
  assert.equal(await region.locator('[data-scene-card]').count(), 8)
  await reveal()
  assert.deepEqual(errors, [])
  await page.close()
 }
 assert.equal(await fingerprintBuild('dist'), build)
 console.log('PASS: stress tile reuse, motion toggle, document/viewport visibility and reduced-motion suspension, route teardown.')
} finally {
 await browser?.close()
 await server.close()
}
