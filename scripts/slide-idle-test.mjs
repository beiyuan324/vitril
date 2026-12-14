import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

// Regression: an invisible loading mark must not animate throughout the page.
const server = await preview({
 configFile: false, logLevel: 'error',
 preview: { host: '127.0.0.1', port: 4384, strictPort: true },
})
let browser
try {
 browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args: packaged.args })
 for (const reducedMotion of ['no-preference', 'reduce']) {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, reducedMotion })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.goto('http://127.0.0.1:4384/demo')
  await page.locator('#app[data-vue-ready="true"]').waitFor()
  const slide = page.getByRole('slider', { name: '滑动确认发送' })
  const icon = slide.locator('[data-glass-slide="spinner"] svg')
  await slide.scrollIntoViewIfNeeded()
  const running = () => icon.evaluate(svg => svg.getAnimations().filter(a => a.playState === 'running').length)
  assert.equal(await running(), 0, 'An idle slider must not spin, even while on screen')
  // Retain the actual CSS event so a busy host cannot miss the short pending state.
  await icon.evaluate(svg => {
   window.spinnerStarts = []
   svg.addEventListener('animationstart', event => {
    window.spinnerStarts.push({ name: event.animationName, visible: Number(getComputedStyle(svg.parentElement).opacity) > 0 })
   })
  })
  await slide.press('End')
  await page.getByRole('complementary', { name: 'Notifications' }).getByText('Message sent', { exact: true }).waitFor()
  assert.deepEqual(await page.evaluate(() => window.spinnerStarts),
   [{ name: reducedMotion === 'reduce' ? 'glass-breathe' : 'glass-spin', visible: true }],
   'A visible pending operation still signals progress and honors reduced motion')
  await page.waitForFunction(() => {
   const mark = document.querySelector('[data-glass-slide="spinner"]')
   return mark && Number(getComputedStyle(mark).opacity) === 0 && !mark.getAnimations({ subtree: true }).length
  })
  const scene = page.locator('[data-showcase-scene]')
  await scene.getByRole('button', { name: '密度：8', exact: true }).click()
  await scene.getByLabel('渲染压力滚动区').scrollIntoViewIfNeeded()
  assert.equal(await scene.locator('[data-scene-card]').count(), 30)
  if (reducedMotion === 'no-preference') {
   await page.waitForFunction(() => document.querySelector('.aurora-ribbon')?.getAnimations().some(a => a.playState === 'running'))
  }
  assert.equal(await running(), 0, 'The offscreen spinner must not keep updating the scene')
  assert.deepEqual(errors, [])
  await page.close()
 }
 console.log('PASS: the slide spinner animates only while visible and stops after success, including reduced motion')
} finally {
 await browser?.close()
 await server.close()
}
