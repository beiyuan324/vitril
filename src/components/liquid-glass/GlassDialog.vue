<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import {
 DialogRoot, DialogTrigger, DialogPortal, DialogOverlay, DialogContent, DialogTitle, DialogDescription, DialogClose,
 AlertDialogRoot, AlertDialogTrigger, AlertDialogPortal, AlertDialogOverlay, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogCancel,
} from './reka-bridge.js'
import GlassCard from './GlassCard.vue'
import GlassButton from './GlassButton.vue'
import { SURFACE_CARD, popupTint } from './glass-popup'
import type { GlassOptics } from './glass-layer'
const props=withDefaults(defineProps<{
 maxWidth?:string;scrollLabel?:string;trigger:string;title?:string;description?:string;alert?:boolean;modal?:boolean;inline?:boolean;dim?:number;tint?:number;blur?:number;optics?:GlassOptics
 closeOnEscape?:boolean;closeOnOutside?:boolean
 triggerSize?:'sm'|'md'|'lg'|'xl'; showTrigger?:boolean; disabled?:boolean; trapFocus?:boolean; stack?:boolean
}>(),{modal:true,dim:.3,blur:10.25,showTrigger:true,closeOnEscape:true,closeOnOutside:true})
const open=defineModel<boolean>('open',{default:false})
// A footer may await a save before calling close. Only let its callback
// dismiss the opening in which the save started, including across unmount.
const closeThisOpening=shallowRef<() => void>(()=>{})
watch(open,(visible,_,cleanup)=>{
 if(!visible)return
 let current=true
 closeThisOpening.value=()=>{if(current&&open.value)open.value=false}
 cleanup(()=>{current=false})
},{flush:'sync',immediate:true})
const emit=defineEmits<{openAutoFocus:[event:Event];closeAutoFocus:[event:Event]}>()
const parts=computed(()=>props.alert
  ? {root:AlertDialogRoot,trigger:AlertDialogTrigger,portal:AlertDialogPortal,overlay:AlertDialogOverlay,content:AlertDialogContent,title:AlertDialogTitle,desc:AlertDialogDescription,close:AlertDialogCancel}
  : {root:DialogRoot,trigger:DialogTrigger,portal:DialogPortal,overlay:DialogOverlay,content:DialogContent,title:DialogTitle,desc:DialogDescription,close:DialogClose})
const glass=computed<GlassOptics>(() => ({...SURFACE_CARD.optics,...props.optics,dark:{...SURFACE_CARD.optics.dark,
  ...(props.optics?.borderColor ? {borderColor:props.optics.borderColor}:{}),
  ...(props.optics?.borderAlpha !== undefined ? {borderAlpha:props.optics.borderAlpha}:{}),...props.optics?.dark}}))
// Reka dispatches these events on the active layer. Keep its focus stack,
// IME handling and AlertDialog's stricter outside policy intact.
function escape(e:KeyboardEvent){
 if(!props.closeOnEscape||e.isComposing)e.preventDefault()
}
function outside(e:Event){
 if(!props.closeOnOutside)e.preventDefault()
}
// 焦点循环会阻止浏览器自动滚动，只调整当前弹窗的正文。
function revealFocus(e:FocusEvent){
 const body=e.currentTarget as HTMLElement, target=e.target
 if(!(target instanceof HTMLElement)||target===body||body.scrollHeight<=body.clientHeight||!target.matches(':focus-visible'))return
 const area=body.getBoundingClientRect(), item=target.getBoundingClientRect()
 if(item.top<area.top)body.scrollTop+=item.top-area.top-8
 else if(item.bottom>area.bottom)body.scrollTop+=item.bottom-area.bottom+8
}
function key(e:KeyboardEvent){
 // Leave Escape's default action to the IME, not the layer's window listener.
 if(e.isComposing){
  if(e.key==='Escape')e.stopPropagation()
  return
 }
 if(e.defaultPrevented)return
 if(e.metaKey && e.key==='.'){e.preventDefault();if(props.closeOnEscape)open.value=false;return}
 if(!props.trapFocus || props.modal || e.key!=='Tab')return
 const root=e.currentTarget as HTMLElement
 const targets=Array.from(root.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex]'))
  .filter(el=>el.tabIndex>=0&&!el.matches(':disabled,[aria-disabled=true]')
    &&!el.closest('[inert],[hidden]')&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible')
 const first=targets[0],last=targets[targets.length-1],active=document.activeElement
 if(first&&last&&(e.shiftKey?active===first||active===root:active===last)){
  e.preventDefault();(e.shiftKey?last:first).focus()
 }
}
</script>
<template>
  <component :is="parts.root" v-model:open="open" v-bind="alert ? {} : {modal}">
    <component v-if="showTrigger" :is="parts.trigger" as-child>
      <GlassButton class="max-w-full" :disabled="disabled" :size="triggerSize" icon-position="start">
        <template v-if="$slots['trigger-icon']" #icon><slot name="trigger-icon"/></template>
        <slot name="trigger"><span class="truncate" :title="trigger">{{trigger}}</span></slot>
      </GlassButton>
    </component>
    <component :is="parts.portal" :disabled="inline">
      <component v-if="modal && dim>0" :is="parts.overlay" data-glass-skip :class="[inline?'absolute':'fixed','glass-vue-overlay inset-0 z-40']" :style="{background:'rgb(0 0 0 / '+Math.min(1,dim)+')'}" />
      <div v-if="inline && !modal && open && dim>0" aria-hidden="true" data-glass-skip data-state="open" class="glass-vue-overlay pointer-events-none absolute inset-0 z-40" :style="{background:'rgb(0 0 0 / '+Math.min(1,dim)+')'}" />
      <component :is="parts.content" as-child @keydown="key" @escape-key-down="escape" @interact-outside="outside"
        @open-auto-focus="emit('openAutoFocus',$event)" @close-auto-focus="emit('closeAutoFocus',$event)">
        <GlassCard :style="maxWidth ? {width:`min(${maxWidth}, calc(100% - 2rem))`} : undefined" data-glass-skip :tint="tint ?? popupTint()" :blur="blur" :optics="glass"
         :class="['glass-vue-dialog group/glass inset-0 z-50 m-auto flex h-fit flex-col rounded-[38px] px-[22px] text-[15px] outline-none',inline?'absolute max-h-[min(100%,calc(100dvh-2rem))]':'fixed max-h-[calc(100dvh-2rem)]',alert?'w-[min(20rem,calc(100%-2rem))]':'w-[min(28rem,calc(100%-2rem))]']">
          <span aria-hidden="true" data-vitril-elevation="dialog" class="pointer-events-none absolute inset-0 -z-[3] rounded-[inherit] shadow-[0_28px_70px_rgb(0_0_0/0.16)]" />
          <!-- Scroll the contents, not the surface: its shadow and optical layer
               must stay fixed. The horizontal gutter leaves room for focus rings. -->
          <div @focusin="revealFocus" :aria-label="scrollLabel" :role="scrollLabel ? 'region' : undefined" :tabindex="scrollLabel ? 0 : undefined" class="-mx-3 flex min-h-0 scroll-py-2 flex-col gap-4 overflow-y-auto overscroll-contain rounded-[inherit] px-3 pt-[23px] pb-3.5 [&>*]:shrink-0">
            <slot name="icon" />
            <component :is="parts.title" data-vitril-text-role="title" class="wrap-anywhere text-xl font-semibold tracking-tight"><slot name="title">{{title || trigger}}</slot></component>
            <component :is="parts.desc" data-vitril-text-role="body" :class="description || $slots.description ? 'wrap-anywhere text-sm leading-relaxed opacity-70' : 'sr-only'"><slot name="description">{{description || title || trigger}}</slot></component>
            <slot />
            <div v-if="$slots.footer || $slots.close" :class="['flex gap-2.5',stack?'flex-col':'flex-wrap justify-end']">
              <slot name="footer" :close="closeThisOpening" />
              <component v-if="$slots.close" :is="parts.close" class="inline-flex h-12 cursor-pointer items-center justify-center rounded-full bg-current/10 px-5 text-[15px] font-semibold hover:bg-current/15"><slot name="close" /></component>
            </div>
          </div>
        </GlassCard>
      </component>
    </component>
  </component>
</template>
<style>
.glass-vue-overlay[data-state=open]{animation:glass-vue-dim-in .2s ease-out both}
.glass-vue-overlay[data-state=closed]{animation:glass-vue-dim-in .15s ease-out reverse both}
.glass-vue-dialog[data-state=open]{animation:glass-vue-pane-in .6s linear(0,.094,.303,.54,.752,.914,1.02,1.076,1.094,1.089,1.07,1.048,1.027,1.011,1,.993,.991,.991,.993,.995,1) both,glass-vue-dim-in .2s ease-out both}
.glass-vue-dialog[data-state=closed]{animation:glass-vue-pane-out .15s cubic-bezier(.23,1,.32,1) both}
@keyframes glass-vue-dim-in{from{opacity:0}to{opacity:1}}
@keyframes glass-vue-pane-in{from{scale:.92}to{scale:1}}
@keyframes glass-vue-pane-out{to{scale:.97;opacity:0}}
@media(prefers-reduced-motion:reduce){.glass-vue-dialog{animation-duration:1ms!important}}
</style>
