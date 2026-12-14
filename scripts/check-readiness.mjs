import { readFile } from 'node:fs/promises'
import { meetsCloudBudget, sampleMs } from './frame-budget.mjs'
import { fingerprintBuild } from './android-build-fingerprint.mjs'

const profiles=['desktop','mobile-emulation']
const scenarios=['dynamic-background','nested-scroll','tab-interaction']

// A complete, slow measurement is useful. A partial or malformed one is not.
function sample(rows,profile,scenario){
 const found=rows.filter(row=>row?.profile===profile&&row.scenario===scenario)
 const row=found[0]
 if(found.length!==1 || !Number.isInteger(row.frames) || row.frames<1 ||
    ![row.durationMs,row.fps,row.minOneSecondFps,row.p95ms,row.p99ms,row.worstMs].every(n=>Number.isFinite(n)&&n>0) ||
    row.durationMs<sampleMs || Math.abs(row.fps-row.frames*1000/row.durationMs)>.01 ||
    row.p99ms<row.p95ms || row.worstMs<row.p99ms ||
    !Number.isInteger(row.missedVsyncs) || row.missedVsyncs<0 || row.missedVsyncs>row.frames)
  throw Error('Missing, duplicate or invalid sample: '+profile+'/'+scenario)
 if(scenario!=='blank-control' && (row.cards!==30 || row.tier!=='lightweight' || row.opticalContexts!==0 ||
    (scenario==='nested-scroll' && !(Number.isFinite(row.scrollSpan)&&row.scrollSpan>25)) ||
    (scenario==='tab-interaction' && !(Number.isInteger(row.actions)&&row.actions>=8))))
  throw Error('Incomplete production workload: '+profile+'/'+scenario)
 return row
}

try {
 const report=JSON.parse(await readFile(process.env.GLASS_PERF_REPORT??'perf-demo-report.json','utf8'))
 const build=await fingerprintBuild('dist')
 if(report.schemaVersion!==2||report.buildSha256!==build) throw Error('Run npm run perf:demo for this exact performance build.')
 if(!Array.isArray(report.errors)||report.errors.length) throw Error('The run has page errors or no valid error record.')
 if(report.device!=='desktop/headless'||!Array.isArray(report.data)||report.data.length!==profiles.length*scenarios.length||
    !Array.isArray(report.controls)||report.controls.length!==profiles.length)
  throw Error('Expected six cloud workloads and two blank controls.')
 const rows=profiles.flatMap(profile=>scenarios.map(scenario=>sample(report.data,profile,scenario)))
 const controls=profiles.map(profile=>sample(report.controls,profile,'blank-control'))
 const outside=rows.filter(row=>!meetsCloudBudget(row))
 for(const row of rows)console.log(`${row.profile}/${row.scenario}: ${row.fps} fps, worst ${row.worstMs} ms, ${row.missedVsyncs} missed refreshes, lowest second ${row.minOneSecondFps} fps, P95 ${row.p95ms} ms`)
 for(const row of controls)console.log(`${row.profile}/blank-control: ${row.fps} fps, worst ${row.worstMs} ms (diagnostic only)`)
 console.log(`INFO: ${rows.length-outside.length}/${rows.length} within the 55–60 fps cloud reference. Diagnostic only; not a release or device verdict.`)
 if(outside.length)console.log('Outside reference: '+outside.map(row=>row.profile+'/'+row.scenario).join(', '))
} catch(error) {
 console.error('INVALID CLOUD REPORT: '+error.message)
 process.exitCode=1
}
