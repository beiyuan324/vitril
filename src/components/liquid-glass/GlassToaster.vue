<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import GlassCard from './GlassCard.vue'
import GlassButton from './GlassButton.vue'
import { gatherPage } from './glass-gather'
import { toaster as defaultToaster, type createToaster } from './toast'
import type { GlassOptics } from './glass-layer'
const props=withDefaults(defineProps<{toaster?:ReturnType<typeof createToaster>;gather?:boolean;offset?:number;side?:'top'|'bottom';align?:'start'|'center'|'end';tint?:number;blur?:number;optics?:GlassOptics}>(),
 {gather:true,offset:16,side:'top',align:'end',tint:.6,blur:10.25})
const expanded=shallowRef(false), region=shallowRef<HTMLElement>()
const api=computed(()=>props.toaster??defaultToaster)
const items=computed(()=>api.value.items.value)
const display=computed(()=>expanded.value?items.value:items.value.slice(0,3))
const pointers=new Map<number,{id:number;x:number;t:number}>()
const drag=shallowRef<{id:number;offset:number}>()
let cancelLean:(()=>void)|undefined

watch(()=>items.value[0]?.id, (id,previous)=>{
 if(previous!==undefined&&items.value.length<2)expanded.value=false
 if(!props.gather || id===undefined || id===previous)return
 const card=region.value?.querySelector<HTMLElement>('[data-glass-host]')
 if(!card)return
 const rect=card.getBoundingClientRect()
 cancelLean?.()
 cancelLean=gatherPage({x:rect.left+rect.width/2,y:props.side==='top'?rect.top:rect.bottom},
   {skip:el=>el===region.value,haze:40})??undefined
},{flush:'post'})
onScopeDispose(()=>{cancelLean?.();api.value.resume()})
function start(e:PointerEvent,id:number){
 if(e.button!==0 || (e.target as Element)?.closest('button'))return
 const el=e.currentTarget as HTMLElement
 try{el.setPointerCapture(e.pointerId)}catch{}
 pointers.set(e.pointerId,{id,x:e.clientX,t:e.timeStamp})
}
function move(e:PointerEvent){
 const p=pointers.get(e.pointerId);if(!p)return
 drag.value={id:p.id,offset:e.clientX-p.x}
}
function stop(e:PointerEvent){
 const p=pointers.get(e.pointerId);if(!p)return
 pointers.delete(e.pointerId)
 const dx=e.clientX-p.x,ms=e.timeStamp-p.t
 if(e.type==='pointerup'&&(Math.abs(dx)>100 || Math.abs(dx)>30&&Math.abs(dx)/Math.max(ms,1)>.6))api.value.dismiss(p.id)
 drag.value=undefined
}
</script>
<template>
  <Teleport to="body">
    <aside ref="region" aria-label="Notifications" :class="['fixed z-[80] w-[min(22rem,calc(100vw-2rem))]',side==='top'?'top-[var(--toast-offset)]':'bottom-[var(--toast-offset)]',align==='start'?'left-[var(--toast-offset)]':align==='center'?'left-1/2 -translate-x-1/2':'right-[var(--toast-offset)]']"
      :style="{'--toast-offset':offset+'px'}" @pointerenter="api.pause()" @pointerleave="api.resume()" @focusin="api.pause()" @focusout="api.resume()">
      <div v-if="expanded && items.length>1" class="mb-2 flex justify-end gap-2">
        <GlassButton size="sm" @click="expanded=false">Show less</GlassButton><GlassButton size="sm" @click="api.clear()">Clear all</GlassButton>
      </div>
      <TransitionGroup name="glass-toast" tag="div" :class="['relative flex gap-2',side==='bottom'?'flex-col-reverse':'flex-col']">
        <GlassCard v-for="(item,i) in display" :key="item.id" :tint="tint" :blur="blur" :optics="optics" data-glass-skip
          :class="['touch-pan-y rounded-[26px] px-4 py-3',!expanded&&i>0&&'absolute inset-x-0 top-0 pointer-events-none']"
          :role="item.type==='error'?'alert':'status'" :aria-hidden="!expanded&&i>0 || undefined"
          :style="{zIndex:display.length-i,transform:drag?.id===item.id?'translateX('+drag.offset+'px)':!expanded&&i>0?'translateY('+i*7+'px) scale('+(1-i*.045)+')':undefined,transition:drag?.id===item.id?'none':undefined}"
          @pointerdown="start($event,item.id)" @pointermove="move" @pointerup="stop" @pointercancel="stop">
          <div class="flex items-start gap-3">
            <span aria-hidden="true" class="mt-0.5 w-4 shrink-0 text-center">{{item.type==='success'?'✓':item.type==='error'?'!':item.type==='loading'?'◌':'•'}}</span>
            <div class="min-w-0 flex-1"><div class="font-semibold">{{item.title}}</div><div v-if="item.description" class="mt-0.5 text-sm opacity-70">{{item.description}}</div></div>
            <button v-if="i===0 && !expanded&&items.length>1" type="button" :aria-label="'Show all '+items.length+' notifications'" class="rounded-full bg-current/10 px-2 text-sm" @click="expanded=true">+{{items.length-1}}</button>
            <button type="button" :tabindex="!expanded&&i>0?-1:0" class="rounded-full px-1.5 opacity-70" aria-label="Dismiss" @click="api.dismiss(item.id)">×</button>
          </div>
          <button v-if="item.action" type="button" class="mt-2 rounded-full bg-current/10 px-3 py-1 text-xs font-semibold" @click="item.action.run();api.dismiss(item.id)">{{item.action.label}}</button>
        </GlassCard>
      </TransitionGroup>
    </aside>
  </Teleport>
</template>
<style>
.glass-toast-enter-active{transition:opacity .25s,translate .45s cubic-bezier(.16,1.25,.3,1),filter .3s}
.glass-toast-leave-active{transition:opacity .15s,filter .15s,scale .15s}
.glass-toast-enter-from{opacity:0;translate:0 28px;filter:blur(8px)}
.glass-toast-leave-to{opacity:0;filter:blur(10px);scale:1.03}
.glass-toast-move{transition:transform .28s cubic-bezier(.16,1,.3,1)}
@media(prefers-reduced-motion:reduce){.glass-toast-enter-active,.glass-toast-leave-active,.glass-toast-move{transition:opacity .12s}.glass-toast-enter-from,.glass-toast-leave-to{translate:none;scale:1;filter:none}}
</style>
