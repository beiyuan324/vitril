<script setup lang="ts">
import { nextTick, shallowRef } from 'vue'
import { AccordionContent, AccordionHeader, AccordionItem, AccordionRoot, AccordionTrigger } from 'reka-ui'
import { GlassLayer, followGlass, type GlassOptics } from './glass-layer'
import type { GlassTempo } from './engine'
const model=defineModel<string|string[]|undefined>()
const props=withDefaults(defineProps<{
 items:{value:string;label:string;description?:string;disabled?:boolean}[];variant?:'pills'|'tiles';multiple?:boolean;
 bounce?:boolean;tint?:number;blur?:number;optics?:GlassOptics;tempo?:GlassTempo;defaultValue?:string|string[]
}>(),{variant:'pills',bounce:true,tint:.85,blur:3})
const wrap=shallowRef<HTMLDivElement>()
const picked=(value:string)=>(Array.isArray(model.value)?model.value.includes(value):model.value===value)
function set(value:string|string[]|undefined){
 model.value=value
 void nextTick(()=>{if(wrap.value)followGlass(wrap.value)})
}
function step(value:string,delta:number){
 const valid=props.items.filter(i=>!i.disabled),index=valid.findIndex(x=>x.value===value)
 if(index<0||!valid.length)return
 const target=valid[(index+delta+valid.length)%valid.length].value
 set(props.multiple?[target]:target)
 void nextTick(()=>wrap.value?.querySelector<HTMLElement>('[data-glass-accordion-open="true"] [data-glass-accordion-title]')?.focus())
}
</script>
<template>
  <div ref="wrap" class="w-full max-w-xl">
    <AccordionRoot :type="multiple?'multiple':'single'" :default-value="defaultValue" :model-value="model" collapsible :data-glass-tempo="tempo"
      :class="['grid gap-2',variant==='tiles'&&'sm:grid-cols-2']" @update:model-value="set($event as string|string[]|undefined)">
      <AccordionItem v-for="item in items" :key="item.value" :value="item.value" :disabled="item.disabled" data-glass-host
        :data-glass-accordion-open="picked(item.value)" :class="['relative min-w-0 rounded-[24px] border border-black/10 bg-white/60 dark:border-white/15 dark:bg-white/10',variant==='tiles'&&'min-h-20']">
        <GlassLayer :tint="tint" :blur="blur" :optics="optics" :slack="{y:256}" :swell="false" />
        <AccordionHeader class="relative">
          <AccordionTrigger data-glass-accordion-title class="group flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-[inherit] px-5 py-3 text-left text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#3291ff] disabled:opacity-40">
            <span>{{item.label}}</span><span class="transition-transform group-data-[state=open]:rotate-180" aria-hidden="true">⌄</span>
          </AccordionTrigger>
        </AccordionHeader>
        <AccordionContent :class="['glass-accordion-content overflow-hidden',bounce&&'glass-accordion-bounce']">
          <div class="px-5 pb-4 pt-1">
            <slot :item="item"><p>{{item.description}}</p></slot>
            <div class="mt-4 flex gap-2 text-xs font-medium">
              <button type="button" class="rounded-full bg-current/10 px-3 py-1.5" aria-label="Previous" @click="step(item.value,-1)">↑</button>
              <button type="button" class="rounded-full bg-current/10 px-3 py-1.5" aria-label="Next" @click="step(item.value,1)">↓</button>
              <button type="button" class="rounded-full bg-current/10 px-3 py-1.5" @click="set(multiple?[]:undefined)">Close</button>
            </div>
          </div>
        </AccordionContent>
      </AccordionItem>
    </AccordionRoot>
  </div>
</template>
<style>
.glass-accordion-content[data-state=open]{animation:glass-accordion-open .34s cubic-bezier(.16,1,.3,1) both}
.glass-accordion-bounce[data-state=open]{animation-timing-function:linear(0,.09,.3,.55,.79,.97,1.04,1.03,1.01,1)}
.glass-accordion-content[data-state=closed]{animation:glass-accordion-close .22s cubic-bezier(.4,0,.2,1) both}
@keyframes glass-accordion-open{from{height:0}to{height:var(--reka-accordion-content-height)}}
@keyframes glass-accordion-close{from{height:var(--reka-accordion-content-height)}to{height:0}}
@media(prefers-reduced-motion:reduce){.glass-accordion-content[data-state]{animation-duration:1ms}}
</style>
