<script setup lang="ts">
import { computed, shallowRef, useId, type HTMLAttributes } from 'vue'
import { SelectContent, SelectItem, SelectItemText, SelectPortal, SelectRoot, SelectTrigger, SelectValue, SelectViewport } from 'reka-ui'
import type { GlassTempo } from './engine'
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup, usePopupPresence } from './glass-popup'

const model = defineModel<string|null>()
const props = defineProps<{
 label:string; options:{value:string;label:string;disabled?:boolean}[]; defaultValue?:string;
 placeholder?:string;disabled?:boolean;name?:string;tempo?:GlassTempo;class?:HTMLAttributes['class']
}>()
const open = shallowRef(false)
const {present,state} = usePopupPresence(open)
const popup=useGlassPopup({matchWidth:true,tempo:() => props.tempo})
const id=useId()
const chosen=computed(()=>props.options.find(x=>x.value===(model.value??props.defaultValue)))
</script>
<template>
  <SelectRoot :model-value="model ?? undefined" :default-value="defaultValue" :disabled="disabled" :name="name" v-model:open="open" @update:model-value="model=typeof $event==='string' ? $event : null">
    <div class="flex w-64 max-w-full flex-col gap-2" :class="props.class">
      <span :id="id" class="text-sm font-medium text-neutral-900 dark:text-white">{{label}}</span>
      <SelectTrigger :aria-labelledby="id" data-glass-host class="flex h-12 w-full cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/60 pr-4 pl-5 text-[15px] font-medium text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900">
        <GlassPopupAnchor :popup="popup" />
        <SelectValue :placeholder="placeholder">{{chosen?.label ?? placeholder}}</SelectValue>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0 opacity-60"><path d="m6 9 6 6 6-6" /></svg>
      </SelectTrigger>
    </div>
    <SelectPortal v-if="present">
      <SelectContent position="popper" :side-offset="12" :collision-padding="8" prioritize-position sticky="always" data-glass-popup data-glass-skip v-bind="state"
        class="relative z-50 max-h-[calc(100dvh-16px)] rounded-3xl p-1.5 text-[15px] text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        :style="{width:'var(--reka-select-trigger-width)'}">
        <GlassPopupSurface :popup="popup" />
        <SelectViewport data-glass-list class="max-h-72 overflow-y-auto rounded-[18px] outline-none">
          <SelectItem v-for="(o,i) in options" :key="o.value" :value="o.value" :disabled="o.disabled" :style="{'--glass-i':i}"
            class="relative flex h-10 cursor-pointer items-center rounded-2xl px-3.5 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/8 data-[state=checked]:font-semibold dark:data-[highlighted]:bg-white/12">
            <SelectItemText>{{o.label}}</SelectItemText>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>
