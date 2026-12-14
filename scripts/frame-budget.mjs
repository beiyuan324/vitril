export const sampleMs = 6000
const nominalFrame=1000/60

// Use completed frame intervals, not wall-clock sleep or animation callback count
// starting halfway through a frame. Report both sustained rate and individual stalls.
export function summarizeCadence(intervals) {
 if (!Array.isArray(intervals) || !intervals.length ||
     intervals.some(ms=>!Number.isFinite(ms)||ms<=0)) throw Error('Invalid or empty frame trace.')
 const sorted=[...intervals].sort((a,b)=>a-b)
 const round=n=>Math.round(n*100)/100
 const duration=intervals.reduce((a,b)=>a+b,0)
 const p=t=>round(sorted[Math.ceil(t*sorted.length)-1])
 let shortestWindowRate=Infinity, span=0, j=0
 for(let i=0;i<intervals.length;i++){
  while(j<intervals.length&&span<1000){span+=intervals[j++]}
  if(span<1000)break
  shortestWindowRate=Math.min(shortestWindowRate,(j-i)*1000/span)
  span-=intervals[i]
 }
 return {frames:intervals.length,durationMs:round(duration),fps:round(intervals.length*1000/duration),
  minOneSecondFps:Number.isFinite(shortestWindowRate)?round(shortestWindowRate):null,
  p95ms:p(.95),p99ms:p(.99),worstMs:round(sorted.at(-1)),
  missedVsyncs:intervals.filter(ms=>ms>=nominalFrame*1.5).length}
}
export function meets60Hz(row) {
 if(!row || !Number.isFinite(row.durationMs) || row.durationMs < sampleMs-25 ||
    !Number.isInteger(row.frames)||row.frames<350) return false
 // Timing tolerances cover timestamp quantization on nominal 59.94/60 Hz screens;
 // a real skipped refresh (a gap of at least 25 ms) is not rounded away.
 return Number.isFinite(row.fps)&&row.fps>=59.5 &&
   Number.isFinite(row.minOneSecondFps)&&row.minOneSecondFps>=59 &&
   Number.isFinite(row.p95ms)&&row.p95ms>0&&row.p95ms<=17.5 &&
   Number.isFinite(row.worstMs)&&row.worstMs>0&&row.worstMs<25 &&row.missedVsyncs===0
}

// This function also runs verbatim in Android Chrome via CDP. Keep it self-contained.
export async function capturePerformanceScene({scenario,sampleMs}){
     const root=document.querySelector('[data-showcase-scene]')
     const box=root?.querySelector('[aria-label="渲染压力滚动区"]')
     const tabs=[...root?.querySelectorAll('[role=radio][data-value]')??[]]
     const ribbon=root?.querySelector('.aurora-ribbon')
     const guard=()=>{
      const rect=box?.getBoundingClientRect()
      return document.visibilityState==='visible' && root?.getAttribute('data-performance-tier')==='lightweight' &&
       document.documentElement.dataset.glassProfile==='performance' && root.querySelectorAll('[data-scene-card]').length===30 &&
       ribbon?.getAnimations().some(a=>a.playState==='running') &&
       rect && Math.min(innerHeight,rect.bottom)-Math.max(0,rect.top) >= Math.min(rect.height,innerHeight)*.35
     }
     if(!guard())throw Error('The measured 30-card animated scene is not visible in performance mode.')
     if(scenario==='nested-scroll'&&box.scrollHeight-box.clientHeight<20)throw Error('The stress area did not overflow.')
     if(scenario==='tab-interaction'&&tabs.length<2)throw Error('Missing stress scene tab targets.')
     await new Promise(resolve=>requestAnimationFrame(resolve))
     return new Promise((resolve,reject)=>{
      const intervals=[], max=box.scrollHeight-box.clientHeight
      let start=null,last=null,index=0,actions=0,offset=Number(box.scrollTop),minOffset=offset,maxOffset=offset,raf
      const timeout=setTimeout(()=>{cancelAnimationFrame(raf);reject(Error('Frame sampling stalled.'))},sampleMs+10000)
      const step=t=>{
       if(start===null)start=t
       if(last!==null)intervals.push(t-last)
       last=t
       const elapsed=t-start
       if(scenario==='nested-scroll'){
        // Exercise the browser's actual native scrolling path, rather than force a
        // layout from a script write every frame. Sample through each direction change.
        if(elapsed>=index*510){box.scrollTo({top:index%2?0:max,behavior:'smooth'});index++}
        offset=box.scrollTop
        minOffset=Math.min(minOffset,offset);maxOffset=Math.max(maxOffset,offset)
       }
       if(scenario==='tab-interaction'&&elapsed>=index*450){
        const checked=tabs.findIndex(el=>el.getAttribute('aria-checked')==='true')
        tabs[(checked+1)%tabs.length].click()
        index++
        actions++
       }
       if(elapsed<sampleMs){raf=requestAnimationFrame(step);return}
       clearTimeout(timeout)
       if(!guard()||window.__glassOpticalContexts!==0){reject(Error('Unexpected profile change or WebGL initialization.'));return}
       resolve({intervals,actions,scrollSpan:maxOffset-minOffset})
      }
      raf=requestAnimationFrame(step)
     })
    }
