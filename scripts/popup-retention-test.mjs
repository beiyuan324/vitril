import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { fingerprintBuild } from './android-build-fingerprint.mjs'
import { offlineOutput } from './offline-output.mjs'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

// Diagnostic regression for the production demo. No locator, ElementHandle,
// or JSHandle is kept for a panel. A WeakRef alone does not pin the element.
const offline = process.argv.includes('--offline')
const build = offline ? createHash('sha256').update(await readFile(offlineOutput)).digest('hex') : await fingerprintBuild('dist')
const server = offline ? null : await preview({ configFile: false, logLevel: 'error',
 preview: { host: '127.0.0.1', port: 4389, strictPort: true } })
let browser
try {
 browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args: packaged.args })
 console.log(JSON.stringify({ build, offline, chromium: browser.version() }))
 const failures = []
 for (const kind of ['popover', 'dropdown', 'select', 'dialog']) {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2,
   isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const cdp = await page.context().newCDPSession(page)
  if (offline) await page.context().setOffline(true)
  await page.goto(offline ? pathToFileURL(offlineOutput).href : 'http://127.0.0.1:4389/demo')
  await page.waitForFunction(offline => document.querySelector('[data-showcase-scene]') &&
   (offline || document.getElementById('app')?.dataset.vueReady === 'true'), offline)
  const measure = async (expected = 8) => {
   // Leave the task which last touched a panel before forcing a collection.
   await page.waitForTimeout(350)
   await cdp.send('HeapProfiler.collectGarbage')
   const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters')
   const retained = await page.evaluate(expected => {
    const panels = window.panelRefs ?? []
    if (panels.length !== expected) throw Error('Panel sample lost (unexpected full navigation?)')
    return panels.filter(ref => ref.deref()).length
   }, expected)
   return { nodes, jsEventListeners, retained }
  }
  const baseline = await measure(0)
  await page.evaluate(async kind => {
   const wait = async condition => {
    const start = performance.now()
    while (!condition()) {
     if (performance.now() - start > 5000) throw Error(kind + ': timed out waiting for ' + condition)
     await new Promise(resolve => setTimeout(resolve, 16))
    }
   }
   const panel = () => document.querySelector(kind === 'dialog' ? '.glass-vue-dialog[role=dialog]' : '[data-glass-popup]')
   const label = { popover: 'Popover', dropdown: '下拉菜单', dialog: '打开对话框' }[kind]
   const trigger = kind === 'select' ? document.querySelector('#forms button[role=combobox][aria-labelledby]') :
    [...document.querySelectorAll('#layers button')].find(b => b.textContent.includes(label))
   if (!trigger) throw Error('Missing trigger for ' + kind)
   trigger.scrollIntoView({ block: 'center', behavior: 'instant' })
   const key = (el, key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, cancelable: true }))
   const blocked = () => getComputedStyle(document.body).pointerEvents === 'none'
   window.panelRefs = []
   for (let i = 0; i < 8; i++) {
    trigger.focus()
    if (kind === 'popover' || kind === 'dialog') trigger.click()
    else key(trigger, 'Enter')
    await wait(() => panel()?.contains(document.activeElement))
    // Disabling modal behavior can also hide the retention bug. Require
    // the modal body shield to engage and the active panel to stay usable.
    await wait(() => blocked() === (kind !== 'popover') && getComputedStyle(panel()).pointerEvents !== 'none')
    window.panelRefs.push(new WeakRef(panel()))
    key(document.activeElement, 'Escape')
    await wait(() => !panel() && !blocked() && document.activeElement === trigger)
   }
  }, kind)
  await page.waitForTimeout(1100)
  const closed = await measure()
  let exited = null
  if (!offline) {
   await page.evaluate(() => document.querySelector('footer a[href="/sponsors"]').click())
   await page.waitForFunction(() => location.pathname === '/sponsors' && !document.querySelector('[data-showcase-scene]'))
   exited = await measure()
  }
  console.log(JSON.stringify({ kind, baseline, closed, exited }))
  if (closed.retained || exited?.retained) failures.push({ kind, closed, exited })
  assert.deepEqual(errors, [])
  await page.close()
 }
 assert.deepEqual(failures, [], 'Detached popup nodes survived forced collection')
 console.log('PASS: four popup types released 8/8 panels after close' + (offline ? ' offline.' : ' and route exit.'))
} finally {
 await browser?.close()
 await server?.close()
}
