<script setup lang="ts">
import { computed } from 'vue'
import { PopoverClose, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from './reka-bridge.js'
import type { GlassTempo } from './engine'
import { GlassPopupAnchor, GlassPopupSurface, GlassPopupText, popupPlacement, useGlassPopup, usePopupPresence, type GlassPopupFrom } from './glass-popup'
const props = withDefaults(defineProps<{label:string;disabled?:boolean;from?:GlassPopupFrom;tempo?:GlassTempo;over?:'center'|'edge'|'none';side?:'top'|'right'|'bottom'|'left';align?:'start'|'center'|'end';sideOffset?:number}>(),
 {from:'bottom',over:'center',side:'bottom',align:'center'})
const open = defineModel<boolean>('open',{default:false})
const {present,state} = usePopupPresence(open)
const panel = computed(()=>({...state.value,...popupPlacement(props.over==='center' && props.sideOffset===undefined)}))
const popup = useGlassPopup({opening:'morph',from:props.from,tempo:() => props.tempo})
</script>
<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger :disabled="disabled" data-glass-host class="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-[15px] font-medium whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 forced-colors:disabled:opacity-100 forced-colors:disabled:border-dashed dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900">
      <GlassPopupAnchor :popup="popup" />
      <span class="inline-flex items-center gap-[inherit]"><slot name="trigger"><GlassPopupText :text="label" /></slot></span>
    </PopoverTrigger>
    <PopoverPortal v-if="present" force-mount>
      <PopoverContent force-mount v-bind="panel" data-glass-popup data-glass-skip
        :side="over==='center' ? 'bottom' : side" :align="align" :side-offset="sideOffset ?? 0"
        class="group/glass relative z-50 flex max-h-[calc(100dvh-16px)] w-72 max-w-[calc(100vw-1rem)] flex-col rounded-[26px] p-4 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        :class="sideOffset===undefined && over==='edge' && 'data-[side=bottom]:-translate-y-(--reka-popover-trigger-height) data-[side=top]:translate-y-(--reka-popover-trigger-height)'"
        :inert="!open" @keydown.esc="$event.isComposing && $event.stopPropagation()">
        <GlassPopupSurface :popup="popup" />
        <div data-glass-list class="-m-1 flex min-h-0 flex-col gap-3 overflow-y-auto overscroll-contain p-1">
          <slot />
          <PopoverClose v-if="$slots.close" data-glass-pick class="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-current/10 px-5 text-sm font-semibold hover:bg-current/15"><slot name="close" /></PopoverClose>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
