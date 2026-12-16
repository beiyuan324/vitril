import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { preview } from 'vite'
import { standaloneFile } from './standalone-demo.mjs'
import { offlineOutput } from './offline-output.mjs'
import { fingerprintBuild } from './android-build-fingerprint.mjs'

// Keyboard alone misses the nonmodal Popover path. Use real browser input and
// perform SPA re-entry in the same document: a page reload would hide the bug.
const offline = process.argv.includes('--offline')
const single = offline ? await standaloneFile(offlineOutput) : null
const fingerprint = async () => single ? createHash('sha256').update(await readFile(single.file)).digest('hex') : fingerprintBuild('dist')
const server = offline ? null : await preview({ configFile: false, logLevel: 'error', preview: { host: '127.0.0.1', port: 0 } })
const failures = []
let browser
try {
 const origin = server && 'http://127.0.0.1:' + server.httpServer.address().port
 const build = await fingerprint()
 browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? await packaged.executablePath(), args: packaged.args })
 console.log(JSON.stringify({ build, offline, chromium: browser.version() }))
 for (const kind of ['dialog', 'popover']) {
  for (const mode of ['touch', 'keyboard']) {
   const page = await browser.newPage({
    viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
   })
   page.setDefaultTimeout(7000)
   const errors = []
   page.on('pageerror', error => errors.push(error.message))
   if (offline) await page.context().setOffline(true)
   else await page.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort())
   const cdp = await page.context().newCDPSession(page)
   await page.goto(single?.url ?? origin + '/demo')
   // All waits return booleans only; never let the automation client hold
   // an ElementHandle/JSHandle to a retired component, even across visits.
   const wait = async (condition, arg) => (await page.waitForFunction(condition, arg)).dispose()
   if (!offline) await wait(() => document.getElementById('app')?.dataset.vueReady === 'true')
   await page.evaluate(kind => {
    window.probe = {
     trigger: () => [...document.querySelectorAll('#layers button')].find(button =>
      button.textContent.includes(kind === 'dialog' ? '打开对话框' : 'Popover')),
     panel: () => document.querySelector(kind === 'dialog' ? '.glass-vue-dialog[role=dialog]' : '[data-glass-popup][role=dialog]'),
     shield: () => getComputedStyle(document.body).pointerEvents === 'none',
     refs: [], clicks: 0, keys: 0,
    }
    document.addEventListener('click', e => {
     if (e.isTrusted && (probe.trigger()?.contains(e.target) || probe.panel()?.contains(e.target))) probe.clicks++
    }, true)
    document.addEventListener('keydown', e => {
     if (e.isTrusted && (e.key === 'Enter' || e.key === 'Escape')) probe.keys++
    }, true)
   }, kind)
   const tap = async action => {
    const [x, y] = await page.evaluate(([action, kind]) => {
     const button = action === 'exit' ? document.querySelector('footer a[href="/sponsors"]') :
      action === 'open' ? probe.trigger() : [...probe.panel().querySelectorAll('button')].find(button =>
       button.textContent.includes(kind === 'dialog' ? '取消' : '关闭'))
     if (action === 'exit') button.scrollIntoView({ block: 'center', behavior: 'instant' })
     const rect = button.getBoundingClientRect()
     const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2
     if (!button.contains(document.elementFromPoint(x, y))) throw Error('Masked ' + action + ' button')
     return [x, y]
    }, [action, kind])
    await page.touchscreen.tap(x, y)
   }
   let expected = 0
   const measure = async stage => {
    // Exit animations, synthetic mouse events following touch, and focus
    // restoration may finish after DOM removal. Sample once, without retries.
    await page.waitForTimeout(450)
    await cdp.send('HeapProfiler.collectGarbage')
    const { nodes, jsEventListeners } = await cdp.send('Memory.getDOMCounters')
    const { samples, retained, inputs } = await page.evaluate(mode => ({
     samples: probe.refs.length, retained: probe.refs.filter(ref => ref.deref()).length,
     inputs: mode === 'touch' ? probe.clicks : probe.keys,
    }), mode)
    assert.equal(samples, expected, 'SPA navigation must not reset the probe')
    assert.equal(inputs, 2 * expected, 'Every open/close must receive trusted input')
    const row = { kind, mode, stage, samples, retained, nodes, jsEventListeners }
    console.log(JSON.stringify(row))
    if (retained) failures.push(row)
   }
   const counts = [mode === 'touch' ? 24 : 8]
   if (!offline) counts.push(2, 2)
   for (const [visit, count] of counts.entries()) {
    if (visit) await page.goBack()
    await wait(offline => (offline || location.pathname === '/demo') && !!probe.trigger() && !!document.querySelector('[data-showcase-scene]'), offline)
    await page.evaluate(() => probe.trigger().scrollIntoView({ block: 'center', behavior: 'instant' }))
    if (!visit) await measure('base')
    for (let i = 0; i < count; i++) {
     if (mode === 'touch') await tap('open')
     else {
      await page.evaluate(() => probe.trigger().focus({ preventScroll: true }))
      await page.keyboard.press('Enter')
     }
     await wait(modal => !!probe.panel()?.contains(document.activeElement) &&
      getComputedStyle(probe.panel()).pointerEvents !== 'none' && probe.shield() === modal, kind === 'dialog')
     await page.evaluate(() => { probe.refs.push(new WeakRef(probe.panel())) })
     expected++
     if (mode === 'touch') await tap('close')
     else await page.keyboard.press('Escape')
     await wait(() => !probe.panel() && !probe.shield() && probe.trigger() === document.activeElement)
    }
    await measure('close-' + visit)
    if (offline) break
    await tap('exit')
    await wait(() => location.pathname === '/sponsors' && !document.querySelector('[data-showcase-scene]'))
    await measure('exit-' + visit)
   }
   assert.deepEqual(errors, [])
   await page.close()
  }
 }
 assert.equal(await fingerprint(), build, 'Production files changed during retention test')
 assert.deepEqual(failures, [], 'Closed popup elements survived collection under trusted input')
 console.log('PASS: trusted touch and keyboard released Dialog and Popover panels after close' +
  (offline ? ' in the offline demo' : ', SPA exit and two revisits'))
} finally {
 await browser?.close()
 await server?.close()
 await single?.dispose()
}
