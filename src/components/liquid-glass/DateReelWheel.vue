<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import { rubberBand, stepSpring, type Spring } from './engine'
import { DATE_REEL as R, mod } from './date-reel'
const props=withDefaults(defineProps<{label:string;entries:string[];value:number;loop?:boolean;disabled?:boolean;readOnly?:boolean;intro?:boolean;order?:number}>(),{intro:true,order:0})
const emit=defineEmits<{change:[index:number]}>()
const root=shallowRef<HTMLDivElement>()
let targets:HTMLElement[]=[]
const body:Spring={x:props.value,v:0}
let goal=props.value,raf=0,last=0,mode:'spring'|'set'|'wheel'='spring',notify=false
let startTimer:ReturnType<typeof setTimeout>|undefined
let keys='',keyTime=0
let drag:{id:number;y:number;origin:number;trail:{y:number;t:number}[]}|undefined
const inRange=(n:number)=>Math.max(0,Math.min(props.entries.length-1,n))
const index=(n:number)=>props.loop?mod(n,Math.max(1,props.entries.length)):inRange(n)
const bounded=(x:number)=>props.loop?x:x<0?-rubberBand(-x,R.stretch.limit,R.stretch.resistance):x>props.entries.length-1?props.entries.length-1+rubberBand(x-(props.entries.length-1),R.stretch.limit,R.stretch.resistance):x
const motionOff=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
function paint(){
 const mid=Math.round(body.x)
 for(let i=0;i<targets.length;i++){
  const item=targets[i],n=mid+i-5,d=n-body.x, angle=d*R.angle
  const text=(!props.loop&&(n<0||n>=props.entries.length))?'':(props.entries[index(n)]??'')
  if(item.textContent!==text)item.textContent=text
  const radius=R.row*R.radius,z=(1-Math.cos(angle))*radius,y=Math.sin(angle)*radius
  const scale=R.depth*radius/(R.depth*radius+z)
  const opacity=Math.max(0,Math.cos(angle))**R.fade
  item.style.transform=`translate(-50%,calc(-50% + ${(y*scale).toFixed(2)}px)) scale(${scale.toFixed(4)},${(Math.max(.001,Math.cos(angle))*scale).toFixed(4)})`
  item.style.opacity=String(opacity)
  item.style.color=Math.abs(d)<.5?'var(--foreground)':'var(--muted-foreground)'
 }
}
function finished(){
 if(!notify)return
 notify=false
 const next=index(Math.round(goal))
 if(next!==props.value)emit('change',next)
}
function tick(now:number){
 const dt=Math.max(.001,Math.min(.034,(now-last)/1000));last=now
 const moving=stepSpring(body,goal,R[mode==='wheel'?'wheelSpring':mode],dt)
 paint()
 if(moving)raf=requestAnimationFrame(tick);else {raf=0;finished()}
}
function move(to:number,source:typeof mode,commit=false){
 if(!props.entries.length)return
 goal=props.loop?to:inRange(to);mode=source;notify=commit
 if(raf)cancelAnimationFrame(raf)
 if(motionOff()){body.x=goal;body.v=0;raf=0;paint();finished();return}
 last=performance.now();raf=requestAnimationFrame(tick)
}
function toAbsolute(n:number){
 if(!props.loop)return n
 const count=props.entries.length
 return count>0?n+Math.round((body.x-n)/count)*count:n
}
onMounted(()=>{
 targets=Array.from(root.value?.querySelectorAll<HTMLElement>('[data-reel-line]')??[])
 if(props.intro&&!motionOff()){
  body.x=props.value+R.intro+props.order
  paint()
  startTimer=setTimeout(()=>move(toAbsolute(props.value),'set'),(R.reveal.turn+R.stagger*props.order)*1000)
 }else paint()
})
watch(()=>props.value,(v)=>{if(index(Math.round(goal))!==v)move(toAbsolute(v),'set');else paint()},{flush:'post'})
watch(()=>props.entries,()=>{if(!raf)body.x=goal=toAbsolute(props.value);paint()},{flush:'post'})
onScopeDispose(()=>{cancelAnimationFrame(raf);clearTimeout(startTimer)})
function down(e:PointerEvent){
 if(e.button!==0||props.disabled||props.readOnly||drag)return
 clearTimeout(startTimer)
 cancelAnimationFrame(raf);raf=0;body.v=0
 const el=e.currentTarget as HTMLElement
 try{el.setPointerCapture(e.pointerId)}catch{}
 el.focus({preventScroll:true})
 drag={id:e.pointerId,y:e.clientY,origin:body.x,trail:[{y:e.clientY,t:e.timeStamp}]}
}
function dragMove(e:PointerEvent){
 if(!drag||drag.id!==e.pointerId)return
 drag.trail.push({y:e.clientY,t:e.timeStamp})
 while(drag.trail.length>2&&e.timeStamp-drag.trail[0].t>90)drag.trail.shift()
 body.x=bounded(drag.origin+(drag.y-e.clientY)/R.drag);paint()
}
function up(e:PointerEvent){
 if(!drag||drag.id!==e.pointerId)return
 const d=drag;drag=undefined
 if(e.type==='pointercancel'){move(toAbsolute(props.value),'set');return}
 const dy=d.y-e.clientY,first=d.trail[0],elapsed=e.timeStamp-first.t
 const flick=elapsed>0&&elapsed<150?(first.y-e.clientY)/R.drag/(elapsed/1000):0
 const row=(e.clientY-(e.currentTarget as HTMLElement).getBoundingClientRect().top)/R.row-2.5
 const aim=Math.abs(dy)<4 ? d.origin+Math.round(row) : body.x+Math.max(-9,Math.min(9,flick/R.friction))
 move(Math.round(aim),'spring',true)
}
function scroll(e:WheelEvent){
 if(props.disabled||props.readOnly)return
 e.preventDefault()
 const normalized=e.deltaMode===1?e.deltaY*16:e.deltaY
 const steps=Math.sign(normalized)*Math.max(1,Math.round(Math.abs(normalized)/R.wheel))
 move(Math.round(goal)+steps,'wheel',true)
}
function key(e:KeyboardEvent){
 if(props.disabled||props.readOnly)return
 if(e.key==='ArrowUp'||e.key==='ArrowDown'||e.key==='PageUp'||e.key==='PageDown'||e.key==='Home'||e.key==='End'){
  e.preventDefault()
  const n=e.key==='Home'?toAbsolute(0):e.key==='End'?toAbsolute(props.entries.length-1):goal+(e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:e.key==='PageUp'?-5:5)
  move(Math.round(n),'spring',true);return
 }
 if(!/^[\p{L}\d]$/u.test(e.key))return
 const now=performance.now()
 keys=(now-keyTime<700?keys:'')+e.key.toLocaleLowerCase();keyTime=now
 const i=props.entries.findIndex(label=>label.toLocaleLowerCase().startsWith(keys))
 if(i>=0){e.preventDefault();move(toAbsolute(i),'spring',true)}
}
const minWidth=computed(()=>Math.max(2,...props.entries.map(x=>x.length))+'ch')
</script>
<template>
 <div ref="root" role="spinbutton" :aria-label="label" :aria-valuemin="0" :aria-valuemax="entries.length-1" :aria-valuenow="value" :aria-valuetext="entries[value]"
  :aria-disabled="disabled || undefined" :aria-readonly="readOnly || undefined" :tabindex="disabled?-1:0"
  class="relative h-[180px] cursor-ns-resize touch-none rounded-xl px-3 font-mono text-[16px] tabular-nums outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF]"
  :style="{minWidth:'calc('+minWidth+' + 1.5rem)'}" @pointerdown="down" @pointermove="dragMove" @pointerup="up" @pointercancel="up" @wheel="scroll" @keydown="key">
   <span v-for="i in 11" :key="i" data-reel-line aria-hidden="true" class="pointer-events-none absolute top-1/2 left-1/2 whitespace-nowrap will-change-transform" />
 </div>
</template>
