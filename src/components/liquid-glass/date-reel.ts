export const DATE_REEL = {
  row: 36, angle: (20 * Math.PI) / 180, radius: 3.36, depth: 4, fade: 1.5,
  drag: 42, friction: 3, spring: { omega: 17.5, zeta: 1.04 }, set: { omega: 12.75, zeta: 1.04 },
  stretch: { limit: 3, resistance: .5 }, wheel: 60, wheelSpring: { omega: 52.5, zeta: 1.18 }, stagger: .07,
  intro: 6, reveal: { duration: .36, ease: 'cubic-bezier(.22,1,.36,1)', turn: .12 },
}
export const mod=(n:number,m:number)=>((n%m)+m)%m
export const pad2=(n:number)=>String(n).padStart(2,'0')
export function daysIn(y:number,m:number){
 const d=new Date(0)
 d.setUTCFullYear(y,m,0)
 return d.getUTCDate()
}

import type {InjectionKey} from 'vue'
type Tick=(seconds:number,reduced:boolean)=>boolean
export function makeReelClock(){
 const moving=new Map<object,Tick>()
 let raf=0, previous=0
 // One live preference per reel, not a new MediaQueryList per column/frame.
 // Don't create a browser object while rendering the component on the server.
 let preference:MediaQueryList|undefined
 function reducedMotion(){
  return typeof matchMedia==='function' && (preference??=matchMedia('(prefers-reduced-motion: reduce)')).matches
 }
 function work(now:number){
  raf=0
  const dt=Math.min(.05,Math.max(0,(now-previous)/1000))
  previous=now
  const reduced=reducedMotion()
  for(const [key,tick] of moving){
   if(!tick(dt,reduced)&&moving.get(key)===tick)moving.delete(key)
  }
  if(moving.size&&!raf)raf=requestAnimationFrame(work)
 }
 return {
  reducedMotion,
  run(key:object,tick:Tick){
   moving.set(key,tick)
   if(!raf){previous=performance.now();raf=requestAnimationFrame(work)}
  },
  stop(key?:object){
   if(key)moving.delete(key);else moving.clear()
   if(!moving.size&&raf){cancelAnimationFrame(raf);raf=0}
  }
 }
}
export const ReelClock : InjectionKey<ReturnType<typeof makeReelClock>> = Symbol('Liquid Glass date-reel clock')
