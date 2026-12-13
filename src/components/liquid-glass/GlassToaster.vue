<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import GlassCard from './GlassCard.vue'
import GlassButton from './GlassButton.vue'
import { followGlass, type GlassOptics } from './glass-layer'
import { canGather, GATHER, gatherPage } from './glass-gather'
import { SURFACE_CARD } from './glass-popup'
import { springEasing, TOAST_ARRIVE, TOAST_LEAD, TOAST_LEAVE } from './toast-motion'
import { toaster as defaultToaster, type createToaster, type ToastItem } from './toast'

const props=withDefaults(defineProps<{
 toaster?:ReturnType<typeof createToaster>;gather?:boolean;offset?:number;side?:'top'|'bottom';
 align?:'start'|'center'|'end';tint?:number;blur?:number;optics?:GlassOptics;
 expanded?:boolean;title?:string;portalTo?:string;labels?:{less?:string;clear?:string;dismiss?:string}
}>(),{gather:true,offset:16,side:'top',align:'end',tint:.6,blur:10.25,title:'Notifications',portalTo:'body'})
const listed=shallowRef(false), region=shallowRef<HTMLElement>(), stack=shallowRef<HTMLDivElement>()
const frontHeight=shallowRef(0), pinnedHead=shallowRef(false)
const api=computed(()=>props.toaster??defaultToaster)
const items=computed(()=>api.value.items.value)
const expanded=computed(()=>props.expanded||listed.value&&items.value.length>1)
const display=computed(()=>expanded.value?items.value:items.value.slice(0,3))
const showHead=computed(()=>expanded.value&&items.value.length>1)
const pointers=new Map<number,{id:number;x:number;y:number;t:number;axis?:'x'|'y'}>()
const drag=shallowRef<{id:number;x:number;y:number}>()
const exits=new Map<number,{x:number;y:number}>()
const arrivals=new Map<number,{met:boolean;delay:number}>()
const entering=shallowRef<number>()
const lastPress=shallowRef<{x:number;y:number}>()
const motion=springEasing(TOAST_ARRIVE)
let stopGather:(()=>void)|undefined
let timer:ReturnType<typeof setTimeout>|undefined, headTimer:ReturnType<typeof setTimeout>|undefined
let hovering=false, focusInside=false
const glass=computed<GlassOptics>(()=>({...SURFACE_CARD.optics,...props.optics,dark:{...SURFACE_CARD.optics.dark,
 ...(props.optics?.borderColor?{borderColor:props.optics.borderColor}:{}),
 ...(props.optics?.borderAlpha!==undefined?{borderAlpha:props.optics.borderAlpha}:{}),...props.optics?.dark}}))
function keepTimers(){if(hovering||focusInside)api.value.pause();else api.value.resume()}
function setHover(next:boolean){hovering=next;keepTimers()}
function setFocus(e:FocusEvent,next:boolean){
 if(next){
  focusInside=true
  if(items.value.length>1 && e.target instanceof Element && e.target.matches(':focus-visible'))listed.value=true
 }else focusInside=e.relatedTarget instanceof Node&&Boolean(region.value?.contains(e.relatedTarget))
 keepTimers()
}
function card(id:number){return stack.value?.querySelector<HTMLElement>('[data-glass-toast="'+id+'"]')}
watch([stack,()=>items.value[0]?.id,expanded],([container,id],_,cleanup)=>{
 if(!container||id===undefined){frontHeight.value=0;return}
 const el=card(id)
 if(!el)return
 const measure=()=>{frontHeight.value=el.offsetHeight}
 const ro=new ResizeObserver(measure);ro.observe(el);measure()
 cleanup(()=>ro.disconnect())
},{flush:'post'})
watch(showHead,show=>{
 clearTimeout(headTimer)
 if(show){pinnedHead.value=true;return}
 headTimer=setTimeout(()=>pinnedHead.value=false,320)
})
watch(()=>items.value[0]?.id,(id)=>{
 if(items.value.length<2)listed.value=false
 if(id===undefined){entering.value=undefined;return}
 if(arrivals.has(id))return
 const met=props.gather&&canGather()
 arrivals.set(id,{met,delay:met?TOAST_LEAD+Math.round(GATHER.in*TOAST_ARRIVE.wait):0})
 entering.value=id
 const frame=region.value
 if(!met||!frame)return
 clearTimeout(timer)
 timer=setTimeout(()=>{
  const el=card(id)
  if(!el||items.value[0]?.id!==id)return
  const rect=el.getBoundingClientRect()
  stopGather?.()
  stopGather=gatherPage({x:rect.left+rect.width/2,y:rect.top+rect.height/2},{skip:el=>el===frame,haze:TOAST_ARRIVE.haze})??undefined
 },TOAST_LEAD)
},{flush:'pre'})
watch(expanded,()=>{if(region.value)followGlass(region.value)},{flush:'post'})
watch(items,(current)=>{
 const still=new Set(current.map(x=>x.id))
 for(const id of arrivals.keys())if(!still.has(id))arrivals.delete(id)
})
onScopeDispose(()=>{stopGather?.();clearTimeout(timer);clearTimeout(headTimer);api.value.resume()})
function press(e: MouseEvent){
 if(expanded.value||items.value.length<2||!(e.target instanceof Element)||e.target.closest('button,a,input,textarea,select'))return
 const down=lastPress.value
 if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)return
 listed.value=true
}
function start(e:PointerEvent,id:number){
 if(e.button!==0 || (e.target as Element)?.closest('button,a,input,textarea,select'))return
 lastPress.value={x:e.clientX,y:e.clientY}
 pointers.set(e.pointerId,{id,x:e.clientX,y:e.clientY,t:e.timeStamp})
 const el=e.currentTarget as HTMLElement
 try{el.setPointerCapture(e.pointerId)}catch{}
}
function move(e:PointerEvent){
 const p=pointers.get(e.pointerId);if(!p)return
 const x=e.clientX-p.x,y=e.clientY-p.y
 if(!p.axis && Math.max(Math.abs(x),Math.abs(y))<5)return
 p.axis??=Math.abs(x)>=Math.abs(y)?'x':'y'
 drag.value={id:p.id,x:p.axis==='x'?x:0,y:p.axis==='y'?y:0}
 if(region.value)followGlass(region.value)
}
function stop(e:PointerEvent){
 const p=pointers.get(e.pointerId);if(!p)return
 pointers.delete(e.pointerId)
 const offset=p.axis==='y'?e.clientY-p.y:e.clientX-p.x,ms=e.timeStamp-p.t
 if(p.axis&&e.type==='pointerup'&&(Math.abs(offset)>100||Math.abs(offset)>30&&Math.abs(offset)/Math.max(ms,1)>.6)){
  const outward=Math.sign(offset)*Math.max(40,Math.abs(offset))
  exits.set(p.id,p.axis==='y'?{x:0,y:outward}:{x:outward,y:0})
  api.value.dismiss(p.id)
 }
 drag.value=undefined
}
function style(item:ToastItem,i:number){
 const dx=drag.value?.id===item.id?drag.value.x:0
 const activeY=drag.value?.id===item.id?drag.value.y:0
 const dy=activeY+(!expanded.value?(props.side==='bottom'?-1:1)*i*10:0)
 const scale=!expanded.value?1-i*.045:1
 return {
  zIndex:display.value.length-i,
  '--toast-motion-scale':String(TOAST_ARRIVE.from),
  '--toast-motion-time':motion.time.toFixed(3)+'s',
  '--toast-motion-ease':motion.easing,
  '--toast-motion-delay':(arrivals.get(item.id)?.delay??0)+'ms',
  '--toast-leave-scale':String(TOAST_LEAVE.scale),
  '--toast-leave-time':TOAST_LEAVE.time+'s',
  '--toast-leave-blur':TOAST_LEAVE.blur+'px',
  transform:`translate(${dx}px,${dy}px) scale(${scale})`,
  transition:drag.value?.id===item.id?'none':undefined,
  height:!expanded.value&&i>0&&frontHeight.value?frontHeight.value+'px':undefined,
 }
}
function beforeLeave(el:Element){
 const node=el as HTMLElement,id=Number(node.dataset.glassToast),out=exits.get(id)
 if(out){node.style.setProperty('--toast-leave-x',out.x+'px');node.style.setProperty('--toast-leave-y',out.y+'px');exits.delete(id)}
 if(region.value)followGlass(region.value)
}
const placement=computed(()=>{
 const edge=`${Math.max(0,props.offset)}px`
 return {
  [props.side]:props.side==='top'?`calc(env(safe-area-inset-top, 0px) + ${edge})`:`calc(env(keyboard-inset-height, 0px) + env(safe-area-inset-bottom, 0px) + ${edge})`,
  ...(props.align==='center'?{left:'50%',translate:'-50% 0'}:props.align==='start'?{insetInlineStart:edge}:{insetInlineEnd:edge}),
 }
})
</script>
<template>
 <Teleport :to="portalTo">
  <aside ref="region" data-glass-skip :aria-label="title" :data-listed="expanded?'':undefined"
    :class="['fixed z-[80] w-[min(22.5rem,calc(100vw-2rem))] [contain:layout] [-webkit-tap-highlight-color:transparent]',!items.length&&!pinnedHead&&'pointer-events-none']"
    :style="placement" @pointerenter="setHover(true)" @pointerleave="setHover(false)" @focusin="setFocus($event,true)" @focusout="setFocus($event,false)" @click="press">
   <div v-if="showHead||pinnedHead" :inert="!showHead" :aria-hidden="!showHead||undefined"
    :class="['liquid-toast-head mb-2 flex items-center justify-between gap-2',!showHead&&'pointer-events-none opacity-0']">
    <span class="text-sm font-semibold">{{title}}</span>
    <div class="flex justify-end gap-2">
     <GlassButton v-if="!props.expanded" size="sm" @click="listed=false">{{labels?.less??'Show less'}}</GlassButton>
     <GlassButton size="sm" @click="api.clear()">{{labels?.clear??'Clear'}}</GlassButton>
    </div>
   </div>
   <div ref="stack">
    <TransitionGroup name="liquid-toast" tag="div" :class="['relative flex gap-2',side==='bottom'?'flex-col-reverse':'flex-col']" @before-leave="beforeLeave">
     <GlassCard v-for="(item,i) in display" :key="item.id" :tint="tint" :blur="blur" :optics="glass" data-glass-skip
       :data-glass-toast="item.id" :data-front="i===0?'':undefined" :data-arriving="entering===item.id?'':undefined"
       :class="['liquid-toast-tile touch-pan-y rounded-[22px] overflow-hidden px-4 py-3',!expanded&&i>0&&'absolute inset-x-0 top-0 pointer-events-none']"
       :role="item.type==='error'?'alert':'status'" :aria-hidden="!expanded&&i>0||undefined" :inert="!expanded&&i>0"
       :style="style(item,i)" @pointerdown="start($event,item.id)" @pointermove="move" @pointerup="stop" @pointercancel="stop">
       <div :class="['liquid-toast-content flex items-start gap-3',!expanded&&i>0&&'opacity-0']">
        <slot name="item" :item="item" :dismiss="()=>api.dismiss(item.id)">
         <span aria-hidden="true" class="mt-0.5 w-4 shrink-0 text-center">{{item.type==='success'?'✓':item.type==='error'?'!':item.type==='loading'?'◌':item.type==='warning'?'⚠':item.type==='info'?'ⓘ':'•'}}</span>
         <div class="min-w-0 flex-1">
          <div class="font-semibold">{{item.title}}</div><div v-if="item.description" class="mt-0.5 text-sm opacity-70">{{item.description}}</div>
          <button v-if="item.action" type="button" class="mt-2 rounded-full bg-current/10 px-3 py-1 text-xs font-semibold" @click="(item.action.onAction??item.action.run)?.();api.dismiss(item.id)">{{item.action.label}}</button>
         </div>
        </slot>
        <button v-if="item.cancel" type="button" class="rounded-full px-2 text-xs" @click="item.cancel.onCancel?.();api.dismiss(item.id)">{{item.cancel.label}}</button>
        <button v-if="i===0&&!expanded&&items.length>1" type="button" :aria-label="'Show all '+items.length+' notifications'" class="rounded-full bg-current/10 px-2 text-sm" @click="listed=true">+{{items.length-1}}</button>
        <button type="button" class="liquid-toast-close rounded-full px-1.5 opacity-70" :aria-label="labels?.dismiss??'Dismiss'" @click="api.dismiss(item.id)">×</button>
       </div>
     </GlassCard>
    </TransitionGroup>
   </div>
  </aside>
 </Teleport>
</template>
<style>
.liquid-toast-head{transition:opacity .2s}
.liquid-toast-content{transition:opacity .2s}
.liquid-toast-enter-active[data-arriving]{animation:liquid-toast-grow var(--toast-motion-time,.6s) var(--toast-motion-ease,ease-out) var(--toast-motion-delay,0ms) both,liquid-toast-fade .2s ease-out var(--toast-motion-delay,0ms) both}
.liquid-toast-leave-active{animation:liquid-toast-leave var(--toast-leave-time,.15s) linear(.2,.55,.8,.93,1) both}
.liquid-toast-leave-active .liquid-toast-content{animation:liquid-toast-word-blur var(--toast-leave-time,.15s) linear(.2,.55,.8,.93,1) both}
.liquid-toast-leave-active .liquid-toast-close{visibility:hidden}
.liquid-toast-move{transition:transform .28s cubic-bezier(.16,1,.3,1)}
@keyframes liquid-toast-grow{from{scale:var(--toast-motion-scale,.8)}to{scale:1}}
@keyframes liquid-toast-fade{from{opacity:0}to{opacity:1}}
@keyframes liquid-toast-leave{to{opacity:0;scale:var(--toast-leave-scale,1.03);translate:var(--toast-leave-x,0) var(--toast-leave-y,0)}}
@keyframes liquid-toast-word-blur{from{filter:blur(calc(var(--toast-leave-blur,10px)*.2))}to{filter:blur(var(--toast-leave-blur,10px))}}
@media(prefers-reduced-motion:reduce){
 .liquid-toast-enter-active[data-arriving]{animation:liquid-toast-fade .12s ease-out both}
 .liquid-toast-leave-active{animation:liquid-toast-fade .12s ease-out reverse both}
 .liquid-toast-leave-active .liquid-toast-content{animation:none}
 .liquid-toast-move{transition:none}
}
</style>
