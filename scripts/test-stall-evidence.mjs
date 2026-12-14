import assert from 'node:assert/strict'
import { test } from 'node:test'
import { timerEvidence, traceEvidence } from './stall-evidence.mjs'

test('timer overlap excludes the scheduled wait, and only counts the clipped overdue part', () => {
  const gaps = [{from:20,to:60},{from:62,to:125}]
  assert.deepEqual(timerEvidence(gaps,10,20,15),{outsideBrowserOverlap:false,timerOverdueOverlapMs:0})
  assert.deepEqual(timerEvidence(gaps,10,30,15),{outsideBrowserOverlap:true,timerOverdueOverlapMs:0})
  assert.deepEqual(timerEvidence(gaps,30,80,15),{outsideBrowserOverlap:true,timerOverdueOverlapMs:28})
  assert.equal(timerEvidence(gaps,45,50,15).timerOverdueOverlapMs,5)
})

const event = (name,ts,dur,tdur,extra = {}) => ({name, ph:'X', pid:11,tid:1,ts,dur,tdur,...extra})
const data = {
  epoch:1_700_000_000_500, endEpoch:1_700_000_000_600, periodMs:15, timerGaps:[],
  frameGaps:[{from:1_700_000_000_510,to:1_700_000_000_560}],
  events:[
    event('scroll-probe-start',1e6), event('scroll-probe-end',1.1e6),
    event('thread_name',0,0,0,{args:{name:'CrRendererMain'}}),
    event('thread_name',0,0,0,{pid:12,tid:1,args:{name:'Chrome_InProcGpuThread'}}),
    event('RunTask',1_005_000,50_000,1000),
    event('FunctionCall',1_010_000,15_000,9000,{args:{data:{url:'site.js'}}}),
    event('FunctionCall',1_031_000,100,50,{args:{data:{functionName:'step'}}}),
    event('RasterTask',1_045_000,40_000,undefined,{pid:12,tid:1}),
    event('Before',999_000,11_000,10_000),
    event('After',1_060_000,70_000,69_000),
  ],
}

test('separates wall and thread time, task boundaries, main and compositor process IDs', () => {
  const {stalls:[gap], callbacks} = traceEvidence(data)
  assert.equal(gap.main.count,3)
  assert.equal(gap.main.traceSpanMs,45)
  assert.equal(gap.main.longestUncoveredMs,5)
  assert.equal(gap.script.traceSpanMs,15.1)
  assert.equal(gap.script.longestUncoveredMs,28.9)
  assert.equal(gap.main.byWall.ms,50)
  assert.equal(gap.main.byWall.overlapMs,45)
  assert.equal(gap.main.byWall.threadMs,1)
  assert.equal(gap.main.byThread.threadMs,9)
  assert.equal(gap.script.byThread.callback,'urlBacked')
  assert.equal(gap.compositor.byWall.overlapMs,15)
  assert.equal(gap.compositor.byWall.main,false)
  assert.equal(gap.compositor.byWall.threadMs,null)
  assert.equal(gap.compositor.byThread,null)
  assert.equal(callbacks.probeNamed.count,1)
  assert.equal(callbacks.urlBacked.count,1)
})

test('retains uncorroborated gaps and rejects missing timing anchors', () => {
  const events = data.events.slice(0,2)
  const result = traceEvidence({...data, events})
  assert.equal(result.anchorDriftMs,0)
  assert.equal(result.stalls.length,1)
  assert.equal(result.stalls[0].main.traceSpanMs,0)
  assert.equal(result.stalls[0].main.longestUncoveredMs,50)
  assert.equal(result.stalls[0].main.byWall,null)
  assert.equal(result.stalls[0].timerOverdueOverlapMs,0)
  assert.throws(() => traceEvidence({...data, events:[]}),/markers/)
})

test('combines overlapping thread spans without counting nested events twice', () => {
  const events = [...data.events, event('nested',1_020_000,6_000,2500),
    event('end',1_058_000,10_000,3000),event('middle',1_054_000,2_000,1000)]
  const result = traceEvidence({...data,events,endEpoch:data.endEpoch+1.25})
  assert.equal(result.anchorDriftMs,-1.25)
  assert.equal(result.stalls[0].main.traceSpanMs,48)
  assert.equal(result.stalls[0].main.longestUncoveredMs,2)
})
