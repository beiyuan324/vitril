import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fingerprintBuild } from './android-build-fingerprint.mjs'
import { summarizeCadence } from './frame-budget.mjs'

// Exercise the actual CLI with synthetic reports, never the production dist or report.
const dir=await mkdtemp(join(tmpdir(),'glass-cloud-fixture-'))
const path=join(dir,'fixture.json')
const cli=fileURLToPath(new URL('./check-readiness.mjs',import.meta.url))
try {
 const dist=join(dir,'dist')
 await mkdir(dist)
 await writeFile(join(dist,'index.html'),'<p>fixture</p>')
 const profiles=['desktop','mobile-emulation']
 const fast=summarizeCadence(Array(360).fill(1000/60))
 const slow=summarizeCadence(Array(300).fill(20))
 const report={
  schemaVersion:2,buildSha256:await fingerprintBuild(dist),device:'desktop/headless',errors:[],
  data:profiles.flatMap(profile=>['dynamic-background','nested-scroll','tab-interaction'].map(scenario=>({
   profile,scenario,cards:30,tier:'lightweight',opticalContexts:0,scrollSpan:scenario==='nested-scroll'?636:0,
   actions:scenario==='tab-interaction'?14:0,...fast,
  }))),
  controls:profiles.map(profile=>({profile,scenario:'blank-control',...slow})),
 }
 async function check(modify,expected){
  const run=structuredClone(report)
  modify(run)
  await writeFile(path,JSON.stringify(run))
  const result=spawnSync(process.execPath,[cli],{cwd:dir,env:{...process.env,GLASS_PERF_REPORT:path},encoding:'utf8'})
  if(result.error)throw result.error
  assert.equal(result.status,expected?0:1,result.stdout+result.stderr)
  if(expected) {
   assert.match(result.stdout,expected)
   assert.doesNotMatch(result.stdout,/PASS|HOLD/)
  } else assert.match(result.stderr,/INVALID CLOUD REPORT/)
 }
 await check(()=>{},/INFO: 6\/6/)
 await check(r=>r.data.forEach(row=>Object.assign(row,slow)),/INFO: 0\/6/)
 await check(r=>Object.assign(r.data[4],summarizeCadence([...Array(358).fill(1000/60),50])),/INFO: 5\/6[\s\S]*Outside reference: mobile-emulation\/nested-scroll/)
 for(const invalidate of [
  r=>r.buildSha256='a'.repeat(64),r=>r.errors.push('page error'),r=>r.data.pop(),
  r=>r.data[0]=r.data[1],r=>r.controls.pop(),r=>r.controls[0].worstMs=null,
  r=>r.data[0].cards=8,r=>r.data[0].opticalContexts=1,r=>r.data[1].scrollSpan=0,r=>r.data[2].actions=0,
  r=>delete r.data[0].minOneSecondFps,r=>r.data[0].fps=1,r=>r.data[0].durationMs=3000,
 ])await check(invalidate)
 console.log('PASS: cloud reference misses stay visible; broken workloads, reports and build mismatches fail.')
} finally {
 await rm(dir,{recursive:true,force:true})
}
