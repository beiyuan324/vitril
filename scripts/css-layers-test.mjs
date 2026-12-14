import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

// Performance hosts keep their CSS but do not need to allocate idle optical layers.
const server = await preview({
 configFile: false, logLevel: 'error',
 preview: { host: '127.0.0.1', port: 4386, strictPort: true },
})
let browser
try {
 browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args: packaged.args })
 for (const [width, height] of [[320, 748], [1280, 800]]) {
  for (const colorScheme of ['light', 'dark']) {
   const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: 'no-preference' })
   page.setDefaultTimeout(10000)
   const errors = []
   page.on('pageerror', error => errors.push(error.message))
   page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
   const open = async route => {
    await page.goto('http://127.0.0.1:4386/' + route)
    await page.locator('#app[data-vue-ready="true"]').waitFor()
    await page.evaluate(() => document.fonts.ready.then(() => null))
    assert.equal(await page.locator('html').getAttribute('data-glass-profile'), 'performance')
    assert.equal(await page.locator('#liquid-glass-styles').count(), 1)
   }
   const checkBadges = async () => {
    const pills = page.locator('[data-glass-badge]')
    assert.ok(await pills.count() > 0)
    assert.equal(await pills.locator('canvas,[data-glass-marquee]').count(), 0)
    const clipped = await pills.evaluateAll(nodes => nodes.filter(node => {
     const label = node.firstElementChild
     return !label || label.scrollWidth > label.clientWidth + 1 ||
      label.scrollHeight > node.clientHeight + 1 || node.scrollWidth > node.clientWidth + 1
    }).map(node => node.textContent))
    assert.deepEqual(clipped, [], 'The static badge text and optional dot must fit')
   }
   await open('demo')
   assert.equal(await page.locator('main header [data-glass-badge]').textContent(), 'CSS 性能模式')
   assert.equal(await page.locator('#core [data-glass-badge]').textContent(), 'New')
   await checkBadges()
   const save = page.getByRole('button', { name: 'Save', exact: true })
   assert.equal(await save.locator('canvas').count(), 0)
   assert.equal(await page.locator('#core .demo-cell > canvas').count(), 0)
   await save.click()
   await page.getByRole('button', { name: 'Saved', exact: true }).waitFor()
   await open('docs/badge')
   await checkBadges()
   assert.ok(await page.locator('[data-glass-badge] [aria-hidden="true"]').count() > 0, 'Preserve caller dot colors')
   await open('docs/button')
   assert.equal(await page.locator('button[data-glass-host] > canvas').count(), 0)
   assert.deepEqual(errors, [])
   await page.close()
  }
 }
 console.log('PASS: CSS-only buttons, cards and badges; readable single labels, both themes, desktop and 320px demo and docs')
} finally {
 await browser?.close()
 await server.close()
}
