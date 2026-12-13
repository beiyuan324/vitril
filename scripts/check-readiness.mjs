import {readFileSync} from 'node:fs'
const measured=JSON.parse(readFileSync('perf-demo-report.json','utf8'))
const moving=(measured.data??[]).find(row=>row.tier==='full'&&/^30 cards/.test(row.name))
const adaptive=(measured.data??[]).find(row=>row.tier==='lightweight'&&/^30 cards, moving/.test(row.name))
const target=25 // internal frame-gap budget for testing, not a user's explicit numeric rate
if(adaptive) console.log('Lightweight moving scene P95:',adaptive.p95ms,'ms')
if(moving) console.log('Full optical moving scene P95:',moving.p95ms,'ms,',moving.frames,'frames')
if(!moving||!Number.isInteger(moving.frames)||moving.frames<40||!Number.isFinite(moving.p95ms)||moving.p95ms<=0||moving.p95ms>target||!Number.isInteger(moving.draws)||moving.draws<=0){
 console.error('HOLD: the full-glass 30-card scene has not demonstrated a sustained frame budget.')
 process.exitCode=1
}
if(!Array.isArray(measured.errors)||measured.errors.length){
 console.error('HOLD: the performance run did not finish free of page errors.')
 process.exitCode=1
}
if(measured.device!=='physical-phone'||!measured.renderer||/swiftshader|llvmpipe|software|basic render/i.test(measured.renderer)||!measured.deviceModel||!measured.osVersion){
 console.error('HOLD: this report cannot establish actual phone GPU performance.')
 process.exitCode=1
}
