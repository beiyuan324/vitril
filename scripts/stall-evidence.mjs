// CDP trace ts/dur/tdur use microseconds. Page gaps are rAF timestamps in epoch
// milliseconds, not the wall times at which callbacks started or pixels appeared.
const ms = us => Math.round(us) / 1000
const key = event => event.pid + ':' + event.tid
const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c))
const byWall = (a,b) => b.dur - a.dur

// Only the overdue part of a delayed timer is evidence of lateness. The first
// period is an intentional wait and must not implicate a contemporaneous frame.
export function timerEvidence(gaps, from, to, periodMs) {
  let outsideBrowserOverlap = false, overdue = 0
  for (const gap of gaps) {
    if (overlap(from, to, gap.from, gap.to) > 0) outsideBrowserOverlap = true
    overdue += overlap(from, to, gap.from + periodMs, gap.to)
  }
  return { outsideBrowserOverlap, timerOverdueOverlapMs: ms(overdue * 1000) }
}

// Union the recorded spans instead of adding parent/child durations. Coverage
// describes wall time inside trace scopes, not CPU use; gaps can include work
// in uninstrumented scopes. The compositor group includes multiple threads.
function coverage(tasks, lo, hi) {
  let cursor = lo, covered = 0, longestUncovered = 0
  for (const e of tasks.slice().sort((a,b) => a.ts - b.ts)) {
    const start = Math.max(lo, e.ts), end = Math.min(hi, e.ts + e.dur)
    if (end <= cursor) continue
    longestUncovered = Math.max(longestUncovered, start - cursor)
    covered += end - Math.max(cursor, start)
    cursor = end
  }
  return { traceSpanMs:ms(covered), longestUncoveredMs:ms(Math.max(longestUncovered, hi - cursor)) }
}

export function traceEvidence({ events, epoch, endEpoch, frameGaps, timerGaps, periodMs }) {
  const start = events.find(e => e.name === 'scroll-probe-start')
  const end = start && events.find(e => e.name === 'scroll-probe-end' && key(e) === key(start))
  if (!start || !end || !(end.ts > start.ts)) throw Error('Missing or invalid Chromium user-timing markers')
  const names = new Map(events.filter(e => e.name === 'thread_name').map(e => [key(e), e.args?.name]))
  const main = e => key(e) === key(start)
  const trace = events.filter(e => e.ph === 'X' && e.dur > 0 &&
    e.ts < end.ts && e.ts + e.dur > start.ts &&
    (e.pid === start.pid || /Compositor|Viz|Raster|GpuThread/.test(names.get(key(e)) ?? '')))
  const info = e => ({
    name:e.name, ms:ms(e.dur), threadMs:Number.isFinite(e.tdur) ? ms(e.tdur) : null,
    at:ms(e.ts - start.ts), main:main(e), thread:names.get(key(e)),
  })
  // Never sum nested CDP events; report wall and thread maxima independently.
  // A long task crossing the frame boundary is not wholly inside that gap.
  const peaks = (rows, describe) => {
    const timed = rows.filter(e => Number.isFinite(e.tdur))
    const max = (a, prop) => a.reduce((p, x) => !p || x[prop] > p[prop] ? x : p, null)
    return {
      count:rows.length,
      byWall:rows.length ? describe(max(rows, 'dur')) : null,
      byThread:timed.length ? describe(max(timed, 'tdur')) : null,
    }
  }
  const script = trace.filter(e => main(e) && e.name === 'FunctionCall')
  const category = e => e.args?.data?.url ? 'urlBacked' :
    ['step','onScroll'].includes(e.args?.data?.functionName) ? 'probeNamed' : 'unclassified'
  const callbacks = Object.fromEntries(['urlBacked','probeNamed','unclassified'].map(group =>
    [group, peaks(script.filter(e => category(e) === group), info)]))
  const stalls = frameGaps.map(({from, to}) => {
    const lo = start.ts + (from - epoch) * 1000, hi = start.ts + (to - epoch) * 1000
    const inside = e => overlap(lo, hi, e.ts, e.ts + e.dur)
    const tasks = trace.filter(e => inside(e) > 0)
    const describe = e => ({ ...info(e), overlapMs:ms(inside(e)),
      ...(e.name === 'FunctionCall' && {callback:category(e)}) })
    const group = rows => ({...peaks(rows, describe), ...coverage(rows, lo, hi)})
    return {
      atMs:ms((from - epoch) * 1000), gapMs:ms((to - from) * 1000),
      ...timerEvidence(timerGaps, from, to, periodMs),
      main:group(tasks.filter(main)),
      script:group(tasks.filter(e => main(e) && e.name === 'FunctionCall')),
      compositor:group(tasks.filter(e => /Compositor|Viz|Raster|GpuThread/.test(names.get(key(e)) ?? ''))),
      work:tasks.filter(e => e.dur >= 1000 && /Layerize|Layout|Paint|Raster|Commit|Draw|Composite|FunctionCall|TickAnimations|BeginMainFrame/.test(e.name))
        .sort((a,b) => inside(b)-inside(a)).slice(0,6).map(describe),
    }
  })
  const renderer = trace.filter(e => main(e) && e.dur >= 1500).sort(byWall).slice(0,35).map(info)
  const renderWork = trace.filter(e => e.dur >= 1500 && /Paint|Raster|Layerize|Layout|Draw/i.test(e.name)).sort(byWall).slice(0,18).map(info)
  const anchorDriftMs = ms(end.ts - start.ts - (endEpoch - epoch) * 1000)
  return { anchorDriftMs, stalls, callbacks, renderer, renderWork }
}
