<script setup lang="ts">
import { shallowRef } from 'vue'
import { PopoverClose, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import type { GlassTempo } from './engine'
import { GlassPopupAnchor, GlassPopupSurface, GlassPopupText, useGlassPopup, usePopupPresence, type GlassPopupFrom } from './glass-popup'
const props = withDefaults(defineProps<{label:string;from?:GlassPopupFrom;tempo?:GlassTempo;over?:'center'|'edge'|'none';side?:'top'|'right'|'bottom'|'left';align?:'start'|'center'|'end';sideOffset?:number}>(),
 {from:'bottom',over:'center',side:'bottom',align:'center'})
const open = defineModel<boolean>('open',{default:false})
const {present,state} = usePopupPresence(open)
const popup = useGlassPopup({opening:'morph',from:props.from,tempo:() => props.tempo})
</script>
<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger data-glass-host class="inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-[15px] font-medium whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900">
      <GlassPopupAnchor :popup="popup" />
      <span class="inline-flex items-center gap-[inherit]"><slot name="trigger"><GlassPopupText :text="label" /></slot></span>
    </PopoverTrigger>
    <PopoverPortal v-if="present" force-mount>
      <PopoverContent force-mount v-bind="state" data-glass-popup data-glass-skip
        :side="over==='center' ? 'bottom' : side" :align="align" :side-offset="sideOffset ?? 0" :avoid-collisions="over!=='center'"
        class="group/glass relative z-50 w-72 max-w-[calc(100vw-1rem)] rounded-[26px] p-4 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        :class="sideOffset !== undefined ? '' : over === 'center' ? 'data-[side=bottom]:-translate-y-1/2 data-[side=top]:translate-y-1/2' : ''"
        :style="sideOffset !== undefined || over==='none' ? {} : { transform: over==='center' ? 'translateY(calc(var(--reka-popover-trigger-height) * -.5))' : 'translateY(calc(var(--reka-popover-trigger-height) * -1))' }"
        :inert="!open">
        <GlassPopupSurface :popup="popup" />
        <div data-glass-list class="flex flex-col gap-3">
          <slot />
          <PopoverClose v-if="$slots.close" data-glass-pick class="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-current/10 px-5 text-sm font-semibold hover:bg-current/15"><slot name="close" /></PopoverClose>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
