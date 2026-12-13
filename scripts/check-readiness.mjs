import {readFileSync} from 'node:fs'
const measured=JSON.parse(readFileSync('perf-demo-report.json','utf8'))
const moving=(measured.data??[]).find(row=>row.tier==='full'&&/^30 cards/.test(row.name))
const adaptive=(measured.data??[]).find(row=>row.tier==='lightweight'&&/^30 cards, moving/.test(row.name))
const target=25 // internal frame-gap budget for testing, not a user's explicit numeric rate
if(adaptive) console.log('Lightweight moving scene P95:',adaptive.p95ms,'ms')
if(moving) console.log('Full optical moving scene P95:',moving.p95ms,'ms,',moving.frames,'frames')
if(!moving||moving.frames<40||moving.p95ms>target){
 console.error('HOLD: the full-glass 30-card scene has not demonstrated a sustained frame budget.')
 process.exitCode=1
}
if(measured.renderer==='SwiftShader'){
 console.error('HOLD: this report cannot establish actual phone GPU performance.')
 process.exitCode=1
}
