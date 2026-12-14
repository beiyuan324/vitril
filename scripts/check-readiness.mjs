import { readFile } from 'node:fs/promises'
import { meetsCloudBudget } from './frame-budget.mjs'
import { fingerprintBuild } from './android-build-fingerprint.mjs'

try {
 const report=JSON.parse(await readFile(process.env.GLASS_PERF_REPORT??'perf-demo-report.json','utf8'))
 const build=await fingerprintBuild('dist')
 if(report.schemaVersion!==2||report.buildSha256!==build) throw Error('Run npm run perf:demo for this exact performance build.')
 if(!Array.isArray(report.errors)||report.errors.length) throw Error('The run has page errors or no valid error record.')
 const rows=report.data??[]
 const missing=[]
 for(const profile of ['desktop','mobile-emulation'])for(const scenario of ['dynamic-background','nested-scroll','tab-interaction']){
  const found=rows.filter(row=>row.profile===profile&&row.scenario===scenario&&row.cards===30&&row.tier==='lightweight'&&row.opticalContexts===0)
  if(found.length!==1||!meetsCloudBudget(found[0]))missing.push(profile+'/'+scenario)
 }
 for(const row of rows)console.log(`${row.profile}/${row.scenario}: ${row.fps} fps, worst ${row.worstMs} ms, ${row.missedVsyncs} missed refreshes`)
 for(const row of report.controls??[])console.log(`${row.profile}/blank-control: ${row.fps} fps, worst ${row.worstMs} ms (diagnostic only)`)
 if(missing.length) throw Error('55–60 fps cloud budget missed or not measured: '+missing.join(', '))
 console.log('PASS: 55–60 fps cloud budget across tested desktop and mobile-emulated workloads. Physical device results are separate.')
} catch(error) {
 console.error('HOLD: '+error.message)
 process.exitCode=1
}
