import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fingerprintBuild } from './android-build-fingerprint.mjs'
import { evaluateAndroidReport } from './check-android-readiness.mjs'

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

const sample = { durationMs: 5000, frames: 292, p95ms: 17.1, over33ms: 4, draws: 650 }
// These are in-memory test fixtures, not hardware evidence or a deliverable report.
const report = {
 schemaVersion: 1, buildSha256: sha, device: 'physical-phone', transport: 'usb',
 deviceModel: 'fixture model', osVersion: 'fixture Android', browser: 'fixture Chrome',
 renderer: 'fixture Adreno', viewport: { width: 390, height: 842, dpr: 3 },
 coldNavigation: { cacheDisabled: true, demoReadyMs: 365 },
 touch: { partialSlide: true, fullSlide: true, rangeDrag: true }, errors: [],
 data: [
  { ...sample, tier: 'lightweight', name: '30 cards, moving backdrop, budgeted live rendering', draws: 0 },
  { ...sample, tier: 'full', name: '30 cards, moving backdrop, full glass' }
 ]
}
assert.deepEqual(evaluateAndroidReport(report, sha), [])
assert.match(evaluateAndroidReport(report, 'f'.repeat(64)).join(), /exact built site/)
assert.match(evaluateAndroidReport({...report,renderer:'ANGLE SwiftShader'},sha).join(), /physical WebGL GPU/)
assert.match(evaluateAndroidReport({...report,data:report.data.slice(0,1)},sha).join(), /exactly one/)
assert.match(evaluateAndroidReport({...report,data:[report.data[0],{...report.data[1],draws:0}]},sha).join(), /draw evidence/)
assert.match(evaluateAndroidReport({...report,data:[report.data[0],{...report.data[1],p95ms:300,frames:8}]},sha).join(), /exceed/)
assert.match(evaluateAndroidReport({...report,touch:{...report.touch,fullSlide:false}},sha).join(), /must all pass/)
assert.match(evaluateAndroidReport({...report,coldNavigation:{cacheDisabled:false}},sha).join(), /cold production demo load/)
console.log('PASS: stable build fingerprint; stale, software, incomplete, slow and absent-touch evidence held')
