import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { fingerprintBuild } from './android-build-fingerprint.mjs'

import { meets60Hz } from './frame-budget.mjs'

const nonempty = value => typeof value === 'string' && value.trim().length > 0

export function evaluateAndroidReport(report, buildSha) {
 const holds = []
 const add = (ok, message) => { if (!ok) holds.push(message) }
 if (!report || typeof report !== 'object') return ['An Android test report is required.']
 add(report.schemaVersion === 2, 'The Android report schema is not supported.')
 add(report.device === 'physical-phone' && report.transport === 'usb' && nonempty(report.deviceModel) &&
   nonempty(report.osVersion) && nonempty(report.browser), 'An identified physical Android device over USB is required.')
 add(report.renderingProfile==='performance','The app did not use the performance rendering profile.')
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
 for(const scenario of ['dynamic-background','nested-scroll','tab-interaction']) {
  const rows=Array.isArray(report.data)?report.data.filter(row=>row?.scenario===scenario&&row.cards===30&&
    row.tier==='lightweight'&&row.opticalContexts===0):[]
  add(rows.length===1&&meets60Hz(rows[0]),scenario+': missing result or nominal 60 Hz frame budget missed.')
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
