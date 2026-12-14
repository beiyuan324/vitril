import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fingerprintBuild } from './android-build-fingerprint.mjs'
import { evaluateAndroidReport } from './check-android-readiness.mjs'
import { meets60Hz, meetsCloudBudget, summarizeCadence } from './frame-budget.mjs'

const dir = await mkdtemp(join(tmpdir(), 'liquid-glass-hash-'))
let sha
try {
 await assert.rejects(fingerprintBuild(dir), /index.html is missing/)
 await mkdir(join(dir, 'assets'))
 await writeFile(join(dir, 'index.html'), '<p>test</p>')
 await writeFile(join(dir, 'assets', 'app.js'), 'console.log(1)')
 const first = await fingerprintBuild(dir)
 assert.equal(await fingerprintBuild(dir), first)
 await writeFile(join(dir, 'assets', 'app.js'), 'console.log(2)')
 sha = await fingerprintBuild(dir)
 assert.notEqual(sha, first)
} finally { await rm(dir, {recursive: true, force: true}) }

const sample = { durationMs: 6000, frames: 360, fps:60, minOneSecondFps:60, p95ms:16.7,
 worstMs:16.7, missedVsyncs:0, opticalContexts:0, cards:30, tier:'lightweight' }
// These are in-memory test fixtures, not hardware evidence or a deliverable report.
const report = {
 schemaVersion: 2, buildSha256: sha, device: 'physical-phone', transport: 'usb',
 deviceModel: 'fixture model', osVersion: 'fixture Android', browser: 'fixture Chrome',
 renderingProfile: 'performance', viewport: { width: 390, height: 842, dpr: 3 },
 coldNavigation: { cacheDisabled: true, demoReadyMs: 365 },
 touch: { partialSlide: true, fullSlide: true, rangeDrag: true }, errors: [],
 data: ['dynamic-background','nested-scroll','tab-interaction'].map(scenario=>({...sample,scenario}))
}
assert.deepEqual(evaluateAndroidReport(report, sha), [])
assert.match(evaluateAndroidReport(report, 'f'.repeat(64)).join(), /exact built site/)
assert.match(evaluateAndroidReport({...report,device:'desktop/headless'},sha).join(), /physical Android/)
assert.match(evaluateAndroidReport({...report,data:report.data.slice(0,2)},sha).join(), /missing result/)
assert.match(evaluateAndroidReport({...report,data:[report.data[0],{...report.data[1],opticalContexts:1},report.data[2]]},sha).join(), /missing result/)
assert.match(evaluateAndroidReport({...report,data:[report.data[0],{...report.data[1],p95ms:300,frames:8},report.data[2]]},sha).join(), /budget missed/)
assert.match(evaluateAndroidReport({...report,touch:{...report.touch,fullSlide:false}},sha).join(), /must all pass/)
assert.match(evaluateAndroidReport({...report,coldNavigation:{cacheDisabled:false}},sha).join(), /cold production demo load/)
assert(meets60Hz(summarizeCadence(Array(360).fill(1000/59.94))), 'Nominal 59.94 Hz must pass')
assert(!meets60Hz(summarizeCadence(Array(330).fill(1000/55))), '55 Hz cannot pass')
assert(!meets60Hz(summarizeCadence([...Array(359).fill(1000/60),34])), 'One genuine skipped frame cannot pass')

assert(meetsCloudBudget(summarizeCadence(Array(330).fill(1000/55))), 'Stable 55 fps must pass in the cloud only')
assert(!meetsCloudBudget(summarizeCadence(Array(324).fill(1000/54))), '54 fps must not pass')
assert(!meetsCloudBudget(summarizeCadence([...Array(359).fill(1000/60),50])), 'A 50 ms stall cannot pass on average fps')
const burst=summarizeCadence([...Array(350).fill(1000/60),...Array(7).fill(1000/30)])
assert(burst.fps>=55 && burst.worstMs<35 && !meetsCloudBudget(burst), 'Repeated stalls in one second cannot pass')
console.log('PASS: production fingerprint, Android 60 Hz and cloud 55–60 fps gate fixtures')
