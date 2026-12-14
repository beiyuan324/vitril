import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { fingerprintBuild } from './android-build-fingerprint.mjs'

const adaptiveName = '30 cards, moving backdrop, budgeted live rendering'
const fullName = '30 cards, moving backdrop, full glass'
const knownSoftware = /swiftshader|llvmpipe|softpipe|software|basic render|lavapipe|virgl|gfxstream|emulator|virtualbox|qemu|ranchu|goldfish/i
const frameBudgetMs = 25
const minimumMs = 4000
const minimumFrames = 100
const nonempty = value => typeof value === 'string' && value.trim().length > 0

export function evaluateAndroidReport(report, buildSha) {
 const holds = []
 const add = (ok, message) => { if (!ok) holds.push(message) }
 if (!report || typeof report !== 'object') return ['An Android test report is required.']
 add(report.schemaVersion === 1, 'The Android report schema is not supported.')
 add(report.device === 'physical-phone' && report.transport === 'usb' && nonempty(report.deviceModel) &&
   nonempty(report.osVersion) && nonempty(report.browser), 'An identified physical Android device over USB is required.')
 add(nonempty(report.renderer) && !knownSoftware.test(report.renderer),
   'The report does not identify a physical WebGL GPU.')
 add(/^[a-f0-9]{64}$/.test(report.buildSha256) && report.buildSha256 === buildSha,
   'The report does not match this exact built site; rebuild and retest.')
 const v = report.viewport
 add(Number.isInteger(v?.width) && v.width > 0 && Number.isInteger(v.height) && v.height > 0 &&
   Number.isFinite(v.dpr) && v.dpr > 0, 'Viewport and device pixel ratio are missing.')
 const cold = report.coldNavigation
 add(cold?.cacheDisabled === true && Number.isFinite(cold.demoReadyMs) && cold.demoReadyMs > 0,
   'A cold production demo load was not recorded.')
 add(['partialSlide', 'fullSlide', 'rangeDrag'].every(name => report.touch?.[name] === true),
   'Slide return, slide confirmation, and touch range change must all pass.')
 add(Array.isArray(report.errors) && report.errors.length === 0,
   'The test did not complete without browser errors.')
 for (const [name, tiers, label] of [[adaptiveName, ['budgeted', 'lightweight'], 'Adaptive glass'], [fullName, ['full'], 'Full glass']]) {
  const rows = Array.isArray(report.data) ? report.data.filter(row => row?.name === name && tiers.includes(row.tier)) : []
  if (rows.length !== 1) { holds.push(label + ': exactly one measured 30-card moving scene is required.'); continue }
  const [{ durationMs, frames, p95ms, over33ms, draws }] = rows
  add(Number.isFinite(durationMs) && durationMs >= minimumMs && Number.isInteger(frames) && frames >= minimumFrames,
    label + ': fewer than 100 measured intervals or under 4 seconds of sampling.')
  add(Number.isFinite(p95ms) && p95ms > 0 && p95ms <= frameBudgetMs &&
    Number.isInteger(over33ms) && over33ms >= 0 && over33ms <= frames && over33ms / frames <= .05,
    label + ': frame gaps exceed the internal performance budget.')
  add(Number.isInteger(draws) && draws >= (label === 'Full glass' ? 1 : 0),
    label + ': missing WebGL draw evidence.')
 }
 return holds
}

async function main() {
 const source = process.argv[2] ?? '.visual/android/real-device.json'
 const report = JSON.parse(await readFile(source, 'utf8'))
 const buildSha = await fingerprintBuild('dist')
 const holds = evaluateAndroidReport(report, buildSha)
 if (holds.length) throw new Error(holds.join('\nHOLD: '))
 console.log('PASS: this production build met the Android touch and 30-card frame budgets on the recorded device.')
 console.log('Scope: one tested Android phone; visual and API parity are separate acceptance checks.')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 try { await main() }
 catch (error) {
  console.error('HOLD: ' + (error.code === 'ENOENT' ? 'Production build or physical Android report missing. Run npm run build and npm run test:android first.' : error.message))
  process.exitCode = 1
 }
}
