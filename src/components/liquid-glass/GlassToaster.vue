<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, watch } from 'vue'
import { FocusScope } from './reka-bridge.js'
import GlassCard from './GlassCard.vue'
import GlassButton from './GlassButton.vue'
import { followGlass, type GlassOptics } from './glass-layer'
import { canGather, GATHER, gatherPage } from './glass-gather'
import { SURFACE_CARD, popupTint } from './glass-popup'
import { springEasing, TOAST_ARRIVE, TOAST_LEAD, TOAST_LEAVE } from './toast-motion'
import { holdToasterTimers, toaster as defaultToaster, type createToaster, type ToastItem } from './toast'

const props=withDefaults(defineProps<{
 toaster?:ReturnType<typeof createToaster>;gather?:boolean;offset?:number;side?:'top'|'bottom';
 align?:'start'|'center'|'end';tint?:number;blur?:number;optics?:GlassOptics;
 expanded?:boolean;title?:string;portalTo?:string;shortcut?:string|null;ariaLabel?:string;labels?:{less?:string;clear?:string;dismiss?:string}
}>(),{gather:true,offset:16,side:'top',align:'end',blur:10.25,title:'Notifications',portalTo:'body',shortcut:'F6'})
const listed=shallowRef(false), region=shallowRef<HTMLElement>(), stack=shallowRef<HTMLDivElement>()
const frontHeight=shallowRef(0), pinnedHead=shallowRef(false)
const api=computed(()=>props.toaster??defaultToaster)
const items=computed(()=>api.value.items.value)
const expanded=computed(()=>props.expanded||listed.value&&items.value.length>1)
const display=computed(()=>expanded.value?items.value:items.value.slice(0,3))
const showHead=computed(()=>expanded.value&&items.value.length>1)
const pointers=new Map<number,{id:number;x:number;y:number;t:number;axis?:'x'|'y'}>()
const drag=shallowRef<{id:number;x:number;y:number;touchPanY:boolean}>()
const exits=new Map<number,{x:number;y:number}>()
const arrivals=new Map<number,{met:boolean;delay:number}>()
const entering=shallowRef<number>()
const lastPress=shallowRef<{x:number;y:number}>()
const motion=springEasing(TOAST_ARRIVE)
let stopGather:(()=>void)|undefined
let timer:ReturnType<typeof setTimeout>|undefined, headTimer:ReturnType<typeof setTimeout>|undefined
let hovering=false, focusInside=false
const interactionPause=shallowRef(false)
let returnTo:HTMLElement|undefined
const sourceDialog=shallowRef<HTMLElement>()
const glass=computed<GlassOptics>(()=>({...SURFACE_CARD.optics,...props.optics,dark:{...SURFACE_CARD.optics.dark,
 ...(props.optics?.borderColor?{borderColor:props.optics.borderColor}:{}),
 ...(props.optics?.borderAlpha!==undefined?{borderAlpha:props.optics.borderAlpha}:{}),...props.optics?.dark}}))
watch([api,interactionPause],([queue,active],_,cleanup)=>{
 if(active){const release=holdToasterTimers(queue);if(release)cleanup(release)}
},{flush:'sync'})
function keepTimers(){interactionPause.value=hovering||focusInside}
function setHover(next:boolean){hovering=next;keepTimers()}
function setFocus(e:FocusEvent,next:boolean){
 const inside=e.relatedTarget instanceof Node&&Boolean(region.value?.contains(e.relatedTarget))
 if(next){
  if(!inside && e.relatedTarget instanceof HTMLElement)returnTo=e.relatedTarget
  if(items.value.length>1 && e.target instanceof Element && e.target.matches(':focus-visible:not([data-toast-more])'))listed.value=true
 }else if(!inside && e.relatedTarget){
  sourceDialog.value=undefined
  returnTo=undefined
 }
 focusInside=next||inside
 keepTimers()
}
function card(id:number){return stack.value?.querySelector<HTMLElement>('[data-glass-toast="'+id+'"]')}
function focusNewest(){
 const newest=items.value[0]
 if(!newest)return
 if(items.value.length>1)listed.value=true
 card(newest.id)?.focus()
}
function restoreFocus(){
 const dialog=sourceDialog.value,target=returnTo
 sourceDialog.value=undefined
 returnTo=undefined
 const active=region.value?.ownerDocument.activeElement
 if(target?.isConnected && target!==target.ownerDocument.body){
  target.focus({preventScroll:true})
  // Reka restores the scope itself for a removed field, but not one that
  // stayed mounted and stopped accepting focus during the visit.
  if(dialog?.contains(target)&&active&&region.value?.contains(active)&&active===target.ownerDocument.activeElement
    &&dialog.matches('[data-state=open]:not([data-nested-dialog-open])')&&!dialog.closest('[hidden],[inert],[aria-hidden=true]')){
   dialog.focus({preventScroll:true})
  }
 }else if(active instanceof HTMLElement && region.value?.contains(active))active.blur()
}
function shortcut(e:KeyboardEvent){
 const panel=region.value
 if(!panel||e.key!==props.shortcut||!items.value.length||e.defaultPrevented||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
 const current=panel.ownerDocument.activeElement
 // A stack already holding focus handles exit before another queue's
 // document listener can claim the same shortcut. Entry stays global.
 const inside=panel.contains(current)
 if(!inside&&e.currentTarget===panel)return
 e.preventDefault()
 if(inside){restoreFocus();return}
 returnTo=current instanceof HTMLElement?current:undefined
 // Only a user-requested transfer from a dialog needs its own temporary
 // scope. A notification arriving must never take focus or pause a trap.
 sourceDialog.value=current?.closest<HTMLElement>('[role=dialog],[role=alertdialog]')??undefined
 if(!sourceDialog.value)focusNewest()
}
watch([region,()=>items.value.length>0,()=>props.shortcut],([panel,active,key],_,cleanup)=>{
 if(!panel||!active||!key)return
 const doc=panel.ownerDocument
 doc.addEventListener('keydown',shortcut)
 cleanup(()=>doc.removeEventListener('keydown',shortcut))
},{flush:'post'})
function escape(e:KeyboardEvent){
 if(e.defaultPrevented || !(e.target instanceof Element))return
 const focused=e.target.closest<HTMLElement>('[data-glass-toast]')
 e.preventDefault();e.stopPropagation()
 if(focused)api.value.dismiss(Number(focused.dataset.glassToast))
 else restoreFocus()
}
function toggleList(next:boolean,e:MouseEvent){
 // A touch or mouse press should not summon focus (or a virtual keyboard)
 // on the control that replaces the one underneath the pointer.
 const transfer=e.detail===0 && e.currentTarget===document.activeElement
 listed.value=next
 if(transfer)void nextTick(()=>region.value?.querySelector<HTMLElement>(next?'[data-toast-less]':'[data-toast-more]')?.focus())
}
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
watch(expanded,open=>{
 if(region.value)followGlass(region.value)
 const focused=stack.value?.ownerDocument.activeElement
 if(open && focused && stack.value?.contains(focused))focused.scrollIntoView({block:'nearest'})
},{flush:'post'})
watch(items,(current,previous)=>{
 const still=new Set(current.map(x=>x.id))
 for(const id of arrivals.keys())if(!still.has(id))arrivals.delete(id)
 if(current.length<2)listed.value=false
 // Only reconcile an active keyboard visit. An unrelated announcement
 // must not take focus from a form or open a collapsed stack on its own.
 const focused=region.value?.ownerDocument.activeElement
 if(!focused || !region.value?.contains(focused) || (!sourceDialog.value&&!focused.matches(':focus-visible')))return
 if(!current.length){restoreFocus();return}
 const tile=focused.closest<HTMLElement>('[data-glass-toast]')
 const id=Number(tile?.dataset.glassToast)
 // If an application moved focus while Vue patched the controls, respect it.
 const recover=(run:()=>void)=>void nextTick(()=>{
  const doc=focused.ownerDocument
  if(doc.activeElement===focused||doc.activeElement===doc.body)run()
 })
 if(focused.matches('[data-toast-more]')&&current.length>1&&id!==current[0]?.id){
  recover(()=>card(current[0].id)?.querySelector<HTMLElement>('[data-toast-more]')?.focus())
 }else if(tile && !still.has(id)){
  const index=previous.findIndex(item=>item.id===id)
  const next=current[index]??current[current.length-1]
  recover(()=>card(next.id)?.focus())
 }else if(current.length<2 && focused.closest('.liquid-toast-head,[data-toast-more]'))recover(focusNewest)
 else if(tile){
  // An arrival must not make the currently operated card inert. If an
  // update removes just its action or cancel button, keep the same card.
  if(!expanded.value&&current[0]?.id!==id)listed.value=true
  if(tile!==focused)recover(()=>{if(!focused.isConnected&&tile.isConnected)tile.focus()})
 }
})
onScopeDispose(()=>{stopGather?.();clearTimeout(timer);clearTimeout(headTimer)})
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
 drag.value={id:p.id,x:p.axis==='x'?x:0,y:p.axis==='y'?y:0,touchPanY:e.pointerType==='touch'&&p.axis==='y'}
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
 node.inert=true;node.setAttribute('aria-hidden','true')
 if(out){node.style.setProperty('--toast-leave-x',out.x+'px');node.style.setProperty('--toast-leave-y',out.y+'px');exits.delete(id)}
 if(region.value)followGlass(region.value)
}
const placement=computed(()=>{
 const edge=`${Math.max(0,props.offset)}px`
 return {
  '--toast-available-height':`calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - env(keyboard-inset-height, 0px) - ${edge} - ${edge})`,
  maxHeight:expanded.value?'var(--toast-available-height)':undefined,
  [props.side]:props.side==='top'?`calc(env(safe-area-inset-top, 0px) + ${edge})`:`calc(env(keyboard-inset-height, 0px) + env(safe-area-inset-bottom, 0px) + ${edge})`,
  ...(props.align==='center'?{left:'50%',translate:'-50% 0'}:props.align==='start'?{insetInlineStart:edge}:{insetInlineEnd:edge}),
 }
})
</script>
<template>
 <Teleport :to="portalTo">
  <FocusScope as-child :present="!!sourceDialog" :loop="!!sourceDialog" @mount-auto-focus.prevent="focusNewest" @unmount-auto-focus.prevent>
  <aside ref="region" data-glass-skip aria-live="off" :aria-label="ariaLabel??title" :aria-hidden="!items.length||undefined" :data-listed="expanded?'':undefined"
    :class="['fixed z-[80] w-[min(22.5rem,calc(100vw-2rem))] [contain:layout] [-webkit-tap-highlight-color:transparent]',expanded&&'flex flex-col',!items.length&&'pointer-events-none',!$slots.item&&'liquid-toast-standard']"
    :style="placement" @pointerenter="setHover(true)" @pointerleave="setHover(false)" @focusin="setFocus($event,true)" @focusout="setFocus($event,false)" @click="press" @keydown.esc="escape" @keydown="shortcut">
   <div v-if="showHead||pinnedHead" :inert="!showHead" :aria-hidden="!showHead||undefined"
    :class="['liquid-toast-head mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-[22px] border border-black/10 bg-white/97 p-1 pl-3 text-neutral-900 dark:border-white/15 dark:bg-neutral-900/97 dark:text-white',
      !showHead&&'pointer-events-none opacity-0',!expanded&&side==='top'&&'liquid-toast-head-overlay']">
    <span class="min-w-0 text-sm font-semibold">{{title}}</span>
    <div class="flex flex-wrap justify-end gap-2">
     <GlassButton v-if="!props.expanded" data-toast-less size="sm" @click="toggleList(false,$event)">{{labels?.less??'Show less'}}</GlassButton>
     <GlassButton size="sm" @click="api.clear()">{{labels?.clear??'Clear'}}</GlassButton>
    </div>
   </div>
   <div ref="stack" data-toast-list :class="expanded&&'min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain'">
    <TransitionGroup name="liquid-toast" tag="div" :class="['relative flex gap-2',side==='bottom'?'flex-col-reverse':'flex-col']" @before-leave="beforeLeave">
     <GlassCard v-for="(item,i) in display" :key="item.id" :tint="tint??popupTint()" :blur="blur" :optics="glass" data-glass-skip
       :data-toast-drag-y="drag?.id===item.id&&drag.touchPanY?'':undefined"
       :data-glass-toast="item.id" :data-front="i===0?'':undefined" :data-arriving="entering===item.id?'':undefined"
       :class="['liquid-toast-tile touch-pan-y rounded-[22px] overflow-hidden px-4 py-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#3291ff]',!expanded&&i>0&&'absolute inset-x-0 top-0 pointer-events-none']"
       :tabindex="expanded||i===0?0:-1"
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
        <button v-if="i===0&&!expanded&&items.length>1" data-toast-more type="button" :aria-label="'Show all '+items.length+' notifications'" class="rounded-full bg-current/10 px-2 text-sm" @click="toggleList(true,$event)">+{{items.length-1}}</button>
        <button type="button" class="liquid-toast-close rounded-full px-1.5 opacity-70" :aria-label="labels?.dismiss??'Dismiss'" @click="api.dismiss(item.id)">×</button>
       </div>
     </GlassCard>
    </TransitionGroup>
   </div>
  </aside>
  </FocusScope>
 </Teleport>
</template>
<style>
.liquid-toast-head{transition:opacity .2s}
/* Keep the top stack still while the heading fades. At either edge the
   compact card can change height; don't animate Dismiss out from under a press. */
.liquid-toast-head-overlay{position:absolute;inset-inline:0;top:0}
aside:not([data-listed]) > .liquid-toast-head[inert] + [data-toast-list] > * > .liquid-toast-move{transition:none}
:root:not([data-glass-profile=optical]) .liquid-toast-tile{border-color:color-mix(in srgb,currentColor 14%,transparent)}
.liquid-toast-content{transition:opacity .2s}
.liquid-toast-standard{container:vitril-notices / inline-size}
.liquid-toast-standard .liquid-toast-content{flex-wrap:wrap;justify-content:flex-end;overflow-wrap:anywhere}
.liquid-toast-standard .liquid-toast-content>div{flex:1 1 7rem}
.liquid-toast-standard .liquid-toast-content :is(.liquid-toast-close,[data-toast-more]){flex-shrink:0;min-inline-size:32px;min-block-size:32px}
@media(pointer:coarse){
 .liquid-toast-standard .liquid-toast-content :is(.liquid-toast-close,[data-toast-more]){min-inline-size:40px;min-block-size:40px}
}
/* Reserve space for the list even with enlarged header controls. A single
   long error must remain scrollable without moving the page underneath. */
.liquid-toast-standard .liquid-toast-head{max-block-size:calc(var(--toast-available-height) / 2);overflow:auto;overscroll-behavior:contain;overflow-wrap:anywhere}
.liquid-toast-standard:not([data-listed]) .liquid-toast-tile[data-front]{max-block-size:var(--toast-available-height);overflow-y:auto;overscroll-behavior:contain}
/* Unlike a rem viewport query, the container also tracks root text zoom.
   Keep the controls above long messages and the entire copy on its own row. */
@container vitril-notices (width < 17rem){
 .liquid-toast-standard .liquid-toast-content{gap:8px}
 .liquid-toast-standard .liquid-toast-content>span{width:1em;margin-inline-end:auto}
 .liquid-toast-standard .liquid-toast-content>div{order:1;flex:1 1 100%}
 .liquid-toast-standard .liquid-toast-head,.liquid-toast-standard .liquid-toast-head>div{gap:4px;padding-inline:4px}
 .liquid-toast-standard .liquid-toast-head button{padding-inline:10px;min-height:40px;height:auto;white-space:normal}
}
.liquid-toast-enter-active[data-arriving]{animation:liquid-toast-grow var(--toast-motion-time,.6s) var(--toast-motion-ease,ease-out) var(--toast-motion-delay,0ms) both,liquid-toast-fade .2s ease-out var(--toast-motion-delay,0ms) both}
/* A retired front must fade in place, not add a flex row and move the
   next tile's buttons between touchstart and the synthesized click. */
aside:not([data-listed]) > [data-toast-list] > * > .liquid-toast-leave-active{position:absolute;inset-inline:0}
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
