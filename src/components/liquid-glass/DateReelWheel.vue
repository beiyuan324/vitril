<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import { rubberBand, stepSpring, type Spring } from './engine'
import { DATE_REEL as R, makeReelClock, mod, ReelClock } from './date-reel'

const props=withDefaults(defineProps<{label:string;entries:string[];values?:number[];value:number;invalid?:boolean;loop?:boolean;disabled?:boolean;readOnly?:boolean;intro?:boolean;order?:number;year?:boolean;minuteStep?:number}>(),
 {intro:true,order:0,minuteStep:1})
const emit=defineEmits<{change:[index:number]}>()
const root=shallowRef<HTMLDivElement>(), drum=shallowRef<HTMLSpanElement>(), lens=shallowRef<HTMLSpanElement>()
const introDone=shallowRef(!props.intro), pressed=shallowRef(false)
const clock=inject(ReelClock,undefined)??makeReelClock()
const token={}
const body:Spring={x:props.value,v:0}
let targets:HTMLElement[] = [], sharp:HTMLElement[] = []
let goal=props.value, mode:'spring'|'set'|'wheel'|'glide'='spring', notify=false
let wheelGoal=props.value,wheelIdle=0,delay=0,rate=R.friction
const inView=shallowRef(false), moving=shallowRef(false)
let visibilityObserver:IntersectionObserver|undefined
let keys='',keyTime=0
let drag:{id:number;x:number;y:number;origin:number;moved:number;trail:{y:number;t:number}[]}|undefined
const inRange=(n:number)=>Math.max(0,Math.min(props.entries.length-1,n))
const index=(n:number)=>props.loop?mod(n,Math.max(1,props.entries.length)):inRange(n)
const bounded=(x:number)=>props.loop?x:x<0?-rubberBand(-x,R.stretch.limit,R.stretch.resistance):x>props.entries.length-1?props.entries.length-1+rubberBand(x-(props.entries.length-1),R.stretch.limit,R.stretch.resistance):x
const reelHeight=2*R.radius*R.row

function paint(){
 const mid=Math.round(body.x), radius=R.row*R.radius, eye=R.depth*radius
 for(let k=-5;k<=5;k++){
  const n=mid+k, slot=mod(n,11), theta=(n-body.x)*R.angle, c=Math.cos(theta)
  const visual=targets[slot], focused=sharp[slot]
  if(!visual||!focused)continue
  const text=(!props.loop&&(n<0||n>=props.entries.length))?'':(props.entries[index(n)]??'')
  const visible=Math.abs(theta)<Math.PI/2-.001
  const p=eye/(eye+radius*(1-c))
  // A zero-depth translate3d still promotes the idle cell on Chromium.
  const transform=visible?`translateY(${(radius*Math.sin(theta)).toFixed(2)}px) scale(${p.toFixed(4)},${(p*c).toFixed(4)})`:'scale(0)'
  if(visual.textContent!==text){visual.textContent=text;focused.textContent=text}
  visual.style.transform=focused.style.transform=transform
  visual.style.opacity=visible ? (c**R.fade).toFixed(3) : '0'
  focused.style.opacity=visible?'1':'0'
 }
}
function finish(){
 moving.value=false
 const landed=index(Math.round(goal))
 goal=body.x=landed;body.v=0
 if(notify){
  notify=false
  if(landed!==props.value){
   emit('change',landed)
   void nextTick(()=>{if(index(Math.round(goal))===landed&&props.value!==landed&&!drag)move(toAbsolute(props.value),'set')})
  }
 }
}
function tick(dt:number,reduced:boolean){
 // Don't run out a decorative stagger after motion has been turned off.
 if(reduced){body.x=goal;finish();paint();return false}
 if(delay>0){delay-=dt;return true}
 if(mode==='glide'){
  const left=(goal-body.x)*Math.exp(-rate*dt)
  body.x=goal-left;body.v=rate*left
  if(Math.abs(left)>=.002){paint();return true}
  finish();paint();return false
 }
 if(mode==='wheel'){
  wheelIdle+=dt
  if(wheelIdle>.15)wheelGoal=Math.round(wheelGoal)
  const moving=stepSpring(body,wheelGoal,R.wheelSpring,dt)
  if(moving||wheelIdle<=.15){paint();return true}
  goal=wheelGoal;finish();paint();return false
 }
 if(stepSpring(body,goal,R[mode],dt)){paint();return true}
 finish();paint();return false
}
function move(to:number,source:typeof mode,commit=false,wait=0){
 if(!props.entries.length)return
 if(commit)introDone.value=true
 goal=props.loop?to:inRange(to);mode=source;notify=commit;delay=wait
 if(clock.reducedMotion()){clock.stop(token);finish();paint();return}
 moving.value=true
 clock.run(token,tick)
}
function toAbsolute(n:number){
 if(!props.loop)return n
 const count=props.entries.length
 return count>0?n+Math.round((body.x-n)/count)*count:n
}
function intro(){
 introDone.value=true
 if(clock.reducedMotion()){paint();return}
 const n=props.entries.length,to=props.value
 let from=to-R.intro-props.order
 if(!props.loop&&from<0)from=(to+R.intro+props.order<n)?to+R.intro+props.order:to===0?Math.min(n-1,1):0
 body.x=from;rate=R.friction
 move(to,'glide',false,R.reveal.turn+R.stagger*props.order)
 paint()
}
onMounted(()=>{
 targets=Array.from(drum.value?.children??[]) as HTMLElement[]
 sharp=Array.from(lens.value?.children??[]) as HTMLElement[]
 if(root.value){
  // Share one observer for the one-shot reveal and transient layer hints.
  visibilityObserver=new IntersectionObserver(records=>{
   const entry=records.at(-1)
   if(!entry)return
   inView.value=entry.isIntersecting
   if(!introDone.value&&entry.intersectionRatio>=.5)intro()
   // Only the entrance glides without a pending change. A held contact
   // can interrupt that glide before the mode changes.
   else if(!entry.isIntersecting&&moving.value&&mode==='glide'&&!notify&&!drag){
    clock.stop(token)
    finish()
    paint()
   }
  },{threshold:[0,.5]})
  visibilityObserver.observe(root.value)
 }
 paint()
})
watch(()=>props.value,v=>{
 // A held contact belongs to the previous selection, not a replacement
 // supplied by the parent. Normal commits already released their pointer.
 if(drag)cancelDrag()
 else if(index(Math.round(goal))!==v)move(toAbsolute(v),'set',false,R.stagger*props.order)
 else paint()
},{flush:'post'})
watch([()=>props.entries,()=>props.values],([next,values],[prev,previousValues])=>{
 // A different step or range can give the same index a new meaning.
 // Relabeling the same numbers (e.g. changing locale) is safe.
 if(drag&&(next.length!==prev.length||values?.some((n,i)=>n!==previousValues?.[i])))cancelDrag()
 if(next.length===prev.length&&next.every((entry,i)=>entry===prev[i]))return
 if(!drag){goal=body.x=toAbsolute(props.value);body.v=0}
 paint()
},{flush:'post'})
watch(()=>props.disabled||props.readOnly,blocked=>{
 if(!blocked)return
 const id=drag?.id
 drag=undefined;pressed.value=false;keys=''
 clock.stop(token)
 moving.value=notify=false
 mode='set';delay=0
 goal=body.x=props.value;body.v=0
 if(id!==undefined&&root.value?.hasPointerCapture(id))root.value.releasePointerCapture(id)
 paint()
},{flush:'post'})
onScopeDispose(()=>{clock.stop(token);visibilityObserver?.disconnect()})
function down(e:PointerEvent){
 if(e.button!==0||props.disabled||drag)return
 const el=e.currentTarget as HTMLElement
 e.preventDefault()
 keys='';pressed.value=true;el.focus({preventScroll:true})
 if(props.readOnly)return
 introDone.value=true;moving.value=true
 clock.stop(token);body.v=0
 try{el.setPointerCapture(e.pointerId)}catch{}
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,origin:body.x,moved:0,trail:[{y:e.clientY,t:performance.now()}]}
}
function cancelDrag(){
 if(!drag)return
 const {id}=drag
 drag=undefined
 if(root.value?.hasPointerCapture(id))root.value.releasePointerCapture(id)
 move(toAbsolute(props.value),'set')
}
function leaveColumn(e:FocusEvent){
 if(e.relatedTarget instanceof Node&&root.value?.contains(e.relatedTarget))return
 pressed.value=false;keys=''
 // A captured contact can outlive focus and release behind a modal.
 // Already released taps and keyboard moves must still settle normally.
 cancelDrag()
}
function dragMove(e:PointerEvent){
 if(!drag||drag.id!==e.pointerId)return
 drag.trail.push({y:e.clientY,t:performance.now()})
 if(drag.trail.length>8)drag.trail.shift()
 drag.moved=Math.max(drag.moved,Math.abs(e.clientY-drag.y))
 body.x=bounded(drag.origin+(drag.y-e.clientY)/R.drag);paint()
}
function up(e:PointerEvent){
 if(!drag||drag.id!==e.pointerId)return
 const d=drag;drag=undefined
 if(e.type!=='pointerup'||Math.abs(e.clientX-d.x)>Math.max(4,d.moved)){move(toAbsolute(props.value),'set');return}
 if(d.moved<4){
  const box=(e.currentTarget as HTMLElement).getBoundingClientRect()
  const y=Math.max(-1,Math.min(1,(e.clientY-(box.top+box.height/2))/(R.radius*R.row)))
  move(Math.round(body.x+Math.asin(y)/R.angle),'spring',true);return
 }
 const recent=d.trail.filter(t=>performance.now()-t.t<60), first=recent[0], last=recent.at(-1)
 const span=first&&last?(last.t-first.t)/1000:0
 const v=span>.004?((first!.y-last!.y)/R.drag)/span:0
 body.v=v
 const past=!props.loop&&(body.x<0||body.x>props.entries.length-1)
 if(!past&&Math.abs(v)>.5){
  const target=props.loop?Math.round(body.x+v/R.friction):inRange(Math.round(body.x+v/R.friction))
  const approach=v/(target-body.x)
  if(approach>1&&approach<8){rate=approach;move(target,'glide',true);return}
  move(target,'spring',true);return
 }
 move(Math.round(body.x),'spring',true)
}
function scroll(e:WheelEvent){
 if(props.disabled||props.readOnly||e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return
 e.preventDefault()
 keys=''
 const dy=e.deltaMode===1?e.deltaY*16:e.deltaMode===2?e.deltaY*reelHeight:e.deltaY
 if(mode!=='wheel'||wheelIdle>.15)wheelGoal=body.x
 const to=wheelGoal+dy/R.wheel
 wheelGoal=props.loop?to:inRange(to)
 wheelIdle=0
 if(clock.reducedMotion()){move(Math.round(wheelGoal),'spring',true);return}
 move(Math.round(wheelGoal),'wheel',true)
}
function key(e:KeyboardEvent){
 if(e.key!=='Shift')pressed.value=false
 if(props.disabled||props.readOnly||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return
 if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key)){
  e.preventDefault()
  keys=''
  const by=e.key==='PageUp'||e.key==='PageDown'?(props.minuteStep>1?3:5):1
  const n=e.key==='Home'?toAbsolute(0):e.key==='End'?toAbsolute(props.entries.length-1):goal+(e.key==='ArrowUp'||e.key==='PageUp'?by:-by)
  move(Math.round(n),'spring',true);return
 }
 if(!/^[\p{L}\d]$/u.test(e.key))return
 const now=performance.now(), numeric=/^\d$/.test(e.key)
 if(now-keyTime>=700||numeric!==/^\d/.test(keys)||numeric&&keys.length>=(props.year?4:2))keys=''
 keys+=e.key.toLocaleLowerCase();keyTime=now
 let i=-1
 if(numeric&&props.values&&(props.loop||props.year)){
  // Interpret the segment's number, not a locale-dependent display prefix:
  // "02" is February and "37" with a five-minute step is 35.
  if(props.year&&keys.length<4){e.preventDefault();return}
  const value=Number(keys)
  if(props.minuteStep>1){
   if(value<60)i=index(Math.round(value/props.minuteStep))
  }else i=props.values.indexOf(value)
 }else i=props.entries.findIndex(label=>label.toLocaleLowerCase().startsWith(keys))
 if(i>=0){e.preventDefault();move(toAbsolute(i),'spring',true)}
}
const minWidth=computed(()=>props.year?'4ch':Math.max(2,...props.entries.map(x=>x.length))+'ch')
const visibleStyle=computed(()=>({opacity:introDone.value?1:0,transition:`opacity ${R.reveal.duration}s ${R.reveal.ease} ${props.order*R.stagger}s`}))
const cellStyle={height:R.row+'px',marginTop:-R.row/2+'px',lineHeight:R.row+'px',opacity:0}
</script>
<template>
 <div ref="root" role="spinbutton" :aria-label="label" :aria-valuemin="values?.[0]??0" :aria-valuemax="values?.at(-1)??entries.length-1" :aria-valuenow="values?.[value]??value" :aria-invalid="invalid||undefined" :aria-valuetext="entries[value]"
  :aria-disabled="disabled||undefined" :aria-readonly="readOnly||undefined" :tabindex="disabled?-1:0" :data-pressed="pressed?'':undefined"
  class="relative cursor-grab touch-pan-x touch-pinch-zoom rounded-xl px-2 text-lg tabular-nums outline-none select-none focus-visible:not-data-pressed:ring-2 focus-visible:not-data-pressed:ring-[#3291FF]"
  :class="inView && moving && 'motion-safe:[&>span>span]:will-change-transform'"
  :style="{minWidth:'calc('+minWidth+' + 1rem)',height:reelHeight+'px'}" @pointerdown="down" @pointermove="dragMove" @pointerup="up" @pointercancel="up" @lostpointercapture="up" @wheel="scroll" @keydown="key" @focusout="leaveColumn">
  <span ref="drum" aria-hidden="true" class="pointer-events-none absolute inset-x-2 inset-y-0 z-0 text-neutral-500 dark:text-neutral-400 motion-reduce:transition-none" :style="visibleStyle">
   <span v-for="i in 11" :key="i" class="absolute inset-x-0 top-1/2 whitespace-nowrap text-center" :style="cellStyle"/>
  </span>
  <span ref="lens" aria-hidden="true" class="pointer-events-none absolute inset-x-2 top-1/2 z-[2] -translate-y-1/2 overflow-hidden font-medium text-neutral-900 dark:text-white motion-reduce:transition-none" :class="invalid&&'!text-[#ff383c] dark:!text-[#ff453a]'"
    :style="{...visibleStyle,height:R.row+'px'}">
   <span v-for="i in 11" :key="i" class="absolute inset-x-0 top-1/2 whitespace-nowrap text-center" :style="cellStyle"/>
  </span>
 </div>
</template>
