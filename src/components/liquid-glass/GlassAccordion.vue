<script setup lang="ts">
import { computed, nextTick, shallowRef, watch, type VNode } from 'vue'
import { AccordionContent, AccordionHeader, AccordionItem, AccordionRoot, AccordionTrigger } from './reka-bridge.js'
import { GlassLayer, useGlassTempo, type GlassOptics } from './glass-layer'
import GlassButton from './GlassButton.vue'
import {
 bindPills, bindTiles, BLUR, DARK, DAMPING, OPTICS, PILLS, ROOM, SLACK, STIFFNESS, TILES, TILES_QUICK, TINT,
} from './accordion-motion'
import type { GlassTempo } from './engine'
type Value = string | string[] | undefined
type Item = { value: string; label: string; description?: string; disabled?: boolean }
type HeaderSlot = (props: { item: Item; open: boolean }) => VNode[]
// Title/status are content of a real native trigger; actions render beside
// the heading in tiles, never inside another button.
defineSlots<{
 default?: (props: { item: Item }) => VNode[]
 title?: HeaderSlot
 status?: HeaderSlot
 'header-actions'?: HeaderSlot
}>()
const model = defineModel<Value>()
const props = withDefaults(defineProps<{
 items: Item[]; variant?: 'pills'|'tiles'; multiple?: boolean;
 bounce?: boolean; controlAlignment?:'after'|'side'; tint?: number; blur?: number; optics?: GlassOptics; tempo?: GlassTempo; defaultValue?: string|string[];
}>(), { variant:'pills', bounce:true, controlAlignment:'after', tint:TINT, blur:BLUR })
const wrap = shallowRef<HTMLDivElement>()
const tempo = useGlassTempo(() => props.tempo)
const quick = computed(() => tempo.value === 'quick')
// Reka expects a scalar for single and an array for multiple. Keep the
// parent's shape at the boundary, including single-item array models.
const raw = computed(() => model.value ?? props.defaultValue)
const list = computed(() => {
 const value = raw.value
 const values = Array.isArray(value) ? value : value ? [value] : []
 const keys = new Set(props.items.map(item => item.value))
 const valid = values.filter(key => keys.has(key))
 return props.multiple ? valid : valid.slice(0,1)
})
const active = computed(() => props.multiple ? list.value : list.value[0] ?? '')
const picked = (value: string) => list.value.includes(value)
const entries = computed(() => props.items.filter(i => !i.disabled))
const flavor = computed(() => props.variant==='tiles' ? SLACK : ROOM)
const glass = computed<GlassOptics>(() => ({ ...OPTICS, ...props.optics, dark:{
 ...DARK, tint:props.tint,
 ...(props.optics?.borderColor ? {borderColor:props.optics.borderColor}:{}),
 ...(props.optics?.borderAlpha !== undefined ? {borderAlpha:props.optics.borderAlpha}:{}),
 ...props.optics?.dark,
} }))
const tintStyle = computed(() => ({'--glass-accordion-tint':Math.min(1,Math.max(0,props.tint))*100+'%',
 '--glass-accordion-blur':Math.max(0,props.blur)+'px'}))
const panels = () => [...wrap.value?.querySelectorAll<HTMLElement>(':scope > [data-glass-accordion] > [data-glass-accordion-item]') ?? []]
const localTrigger = (host?:HTMLElement) => host?.querySelector<HTMLButtonElement>('[data-glass-accordion-title]')
const localContent = (host?:HTMLElement) => host?.querySelector<HTMLElement>('[data-glass-accordion-panel]')
const available = (button?:HTMLButtonElement|null):button is HTMLButtonElement => !!button && !button.disabled && button.tabIndex >= 0
function set(value:Value){
 const next = value ?? (props.multiple ? [] : '')
 model.value = !props.multiple && Array.isArray(raw.value) && typeof next==='string' ? (next ? [next] : []) : next
}
// Header navigation belongs to this accordion, not a nested collection or
// a pill whose label is currently hidden behind its open panel.
function navigate(e:KeyboardEvent){
 if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
 e.stopPropagation()
 if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return
 const buttons=panels().map(localTrigger).filter(available)
 const i=buttons.findIndex(button=>button===e.currentTarget)
 if(i<0)return
 e.preventDefault()
 const n=buttons.length
 const to=e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowUp'?-1:1)+n)%n
 buttons[to].focus()
}
// Wait for the controlled value to actually change. A parent can reject
// or defer a request, or remove an item while its content is focused.
watch([list,entries,()=>props.variant],async ([after],[before])=>{
 const root = wrap.value
 const focus = root?.ownerDocument.activeElement
 if (!root || !(focus instanceof HTMLElement) || !root.contains(focus)) return
 const hosts = panels()
 const host = hosts.find(el => el.contains(focus))
 if (!host && after.length) return // previous/next controls keep their focus
 let key = host?.dataset.glassAccordionItem
 // Closing from the controls (or a different heading) returns to the card.
 if (props.variant==='pills' && !after.length && before.length && (!key || !before.includes(key))) key = before[0]
 if (!key) return
 const index = hosts.findIndex(el => el.dataset.glassAccordionItem===key)
 const inPanel = localContent(host)?.contains(focus)
 await nextTick()
 if (!root.isConnected || (document.activeElement!==focus && document.activeElement!==document.body)) return
 const items = panels()
 const target = items.find(el => el.dataset.glassAccordionItem===key)
 if (target && after.includes(key)) {
  if (inPanel && focus.isConnected) {
   if (document.activeElement!==focus) focus.focus({preventScroll:true})
   return
  }
  if (props.variant==='pills') {
   localContent(target)?.focus({preventScroll:true})
   return
  }
 }
 const button = localTrigger(target)
 if (available(button)) {
  if (document.activeElement!==button) button.focus({preventScroll:true})
  return
 }
 // A removed or disabled heading hands off to the next available neighbor.
 const buttons = items.map(localTrigger)
 const fallback = buttons.slice(index).find(available) ?? buttons.slice(0,index).reverse().find(available)
 fallback?.focus({preventScroll:true})
})
function neighbor(delta:-1|1){
 const i=entries.value.findIndex(item=>list.value.includes(item.value))
 return i<0 ? undefined : entries.value[i+delta]
}
function step(delta:-1|1){
 const to=neighbor(delta)
 if(to) set(props.multiple?[to.value]:to.value)
}
function close(){set(props.multiple?[]:'')}
function key(e:KeyboardEvent){
 if(e.key!=='Escape'||e.defaultPrevented||props.variant!=='pills'||!list.value.length)return
 e.preventDefault();e.stopPropagation();close()
}
watch([wrap, () => props.variant], ([container, variant], _, cleanup) => {
 const root=container?.querySelector<HTMLElement>(':scope > [data-glass-accordion]')
 if(!root)return
 cleanup(variant==='tiles'
  ? bindTiles(root, () => quick.value ? {k:TILES_QUICK.stiffness,c:props.bounce?TILES_QUICK.bounce:TILES_QUICK.flat}
   : {k:STIFFNESS,c:props.bounce?DAMPING.bounce:DAMPING.flat})
  : bindPills(root, () => {}, () => quick.value))
},{flush:'post'})
const fallback='bg-white/(--glass-accordion-tint) text-neutral-900 backdrop-blur-(--glass-accordion-blur) backdrop-saturate-150 dark:bg-black/(--glass-accordion-tint) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'
const tileClasses='relative px-6 rounded-none first:rounded-t-[18px] last:rounded-b-[18px] data-[open]:my-[10px] data-[open]:rounded-[18px] [[data-open]+&]:rounded-t-[18px] has-[+[data-open]]:rounded-b-[18px] [[data-closed]+&]:data-[closed]:-mt-px'
</script>
<template>
 <div ref="wrap" class="w-full max-w-xl">
  <AccordionRoot data-glass-accordion :type="multiple?'multiple':'single'" :model-value="active" collapsible :data-glass-tempo="tempo"
    :data-variant="variant" :data-quick="quick?'':undefined" :style="tintStyle"
    :class="['liquid-accordion relative isolate w-full @container',variant==='tiles'?'flex flex-col':'flex flex-col items-start gap-3',variant==='pills'&&controlAlignment==='side'&&'ps-16 pe-4']"
    @keydown="key" @update:model-value="set($event as Value)">
   <AccordionItem v-for="item in items" :key="item.value" :value="item.value" :disabled="item.disabled"
     data-glass-host :data-glass-accordion-item="item.value" :data-open="picked(item.value)?'':undefined" :data-closed="picked(item.value)?undefined:''"
     :class="[fallback, variant==='tiles' ? tileClasses+' border border-black/8 dark:border-white/8' : 'relative w-fit rounded-[28px] ring-1 ring-black/8 dark:ring-white/8']">
    <GlassLayer :tint="tint" :blur="blur" :optics="glass" :slack="flavor" :except="variant==='tiles'?TILES:PILLS" :swell="false"/>
    <span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[0_1px_2px_rgb(0_0_0/0.05)]" style="z-index:-2"/>
    <template v-if="variant==='tiles'">
     <div :class="$slots['header-actions'] && 'flex min-w-0 items-start gap-2'">
      <AccordionHeader :class="['flex', $slots['header-actions'] && 'min-w-0 flex-1']">
       <AccordionTrigger data-glass-accordion-title @keydown="navigate" class="group -mx-1 flex flex-1 cursor-pointer items-start justify-between gap-4 rounded-lg px-1 py-2.5 text-left text-base font-semibold hover:underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2078df] dark:focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40">
        <span v-if="$slots.status" class="inline-flex flex-wrap items-center gap-1.5 text-left">
         <span><slot name="title" :item="item" :open="picked(item.value)">{{item.label}}</slot></span>
         <slot name="status" :item="item" :open="picked(item.value)" />
        </span>
        <span v-else><slot name="title" :item="item" :open="picked(item.value)">{{item.label}}</slot></span>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="pointer-events-none mt-1 size-4 shrink-0 opacity-60 transition-transform duration-200 group-aria-expanded:rotate-180 motion-reduce:transition-none"><path d="m6 9 6 6 6-6"/></svg>
       </AccordionTrigger>
      </AccordionHeader>
      <div v-if="$slots['header-actions']" class="flex shrink-0 items-center gap-1">
       <slot name="header-actions" :item="item" :open="picked(item.value)" />
      </div>
     </div>
     <AccordionContent force-mount data-glass-accordion-panel :inert="!picked(item.value)" :aria-hidden="!picked(item.value)||undefined" class="liquid-accordion-tile overflow-hidden">
      <div class="liquid-accordion-answer pb-2.5 text-base leading-relaxed text-current/70"><slot :item="item"><p>{{item.description}}</p></slot></div>
     </AccordionContent>
    </template>
    <div v-else data-glass-accordion-clip class="relative size-full overflow-hidden rounded-[inherit]">
     <AccordionHeader data-glass-accordion-heading class="liquid-accordion-heading flex rounded-[inherit]">
      <AccordionTrigger data-glass-accordion-title @keydown="navigate" :tabindex="picked(item.value)?-1:undefined"
        class="liquid-accordion-label flex h-14 w-max origin-left cursor-pointer items-center gap-3 rounded-[inherit] ps-3.5 pe-8 text-left text-base font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2078df] dark:focus-visible:outline-[#3291FF] disabled:cursor-not-allowed disabled:opacity-40 rtl:origin-right">
       <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" class="pointer-events-none size-7 shrink-0"><circle cx="12" cy="12" r="10"/><path d="M8 12h8M12 8v8"/></svg>
       <slot name="title" :item="item" :open="picked(item.value)">{{item.label}}</slot>
       <slot name="status" :item="item" :open="picked(item.value)" />
      </AccordionTrigger>
     </AccordionHeader>
     <AccordionContent force-mount data-glass-accordion-panel tabindex="-1" :inert="!picked(item.value)" :aria-hidden="!picked(item.value)||undefined"
       class="liquid-accordion-card w-max max-w-[min(25rem,calc(100cqw-1rem))] rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2078df] dark:focus-visible:outline-[#3291FF]">
      <div class="liquid-accordion-copy flex flex-col gap-3 p-7 text-base text-pretty">
       <h3 class="font-semibold"><slot name="title" :item="item" :open="true">{{item.label}}</slot></h3>
       <slot :item="item"><p>{{item.description}}</p></slot>
      </div>
     </AccordionContent>
    </div>
   </AccordionItem>
   <div v-if="variant==='pills'" :data-shown="list.length?'':undefined" :inert="!list.length"
     class="liquid-accordion-actions flex items-center gap-2" :class="controlAlignment==='side'&&'absolute start-2 top-1/2 -translate-y-1/2 flex-col gap-5'" aria-label="Accordion controls">
    <GlassButton data-glass-accordion-control size="sm" :aria-disabled="!neighbor(-1)||undefined" :pull="false" class="size-9! px-0!" aria-label="Previous" @click="step(-1)">↑</GlassButton>
    <GlassButton data-glass-accordion-control size="sm" :aria-disabled="!neighbor(1)||undefined" :pull="false" class="size-9! px-0!" aria-label="Next" @click="step(1)">↓</GlassButton>
    <GlassButton data-glass-accordion-control size="sm" :pull="false" class="size-9! px-0!" aria-label="Close" @click="close">×</GlassButton>
   </div>
  </AccordionRoot>
 </div>
</template>
<style>
.liquid-accordion{--shrink:.45s;--label-in:.3s;--label-wait:.2s;--copy-in:.4s;--copy-wait:.15s;--copy-out:.15s;--tile-shrink:.7s}
.liquid-accordion[data-quick]{--shrink:.25s;--label-in:.15s;--label-wait:.15s;--copy-in:.2s;--copy-wait:.1s;--copy-out:.12s;--tile-shrink:.4s}
.liquid-accordion-heading{width:max-content}
[data-open]>[data-glass-accordion-clip]>.liquid-accordion-heading{position:absolute;inset-inline-start:0;top:0}
.liquid-accordion-label{transition:opacity var(--label-in) ease-out var(--label-wait),scale var(--label-in) ease-out var(--label-wait),visibility 0s}
[data-open]>[data-glass-accordion-clip]>.liquid-accordion-heading>.liquid-accordion-label{visibility:hidden;opacity:0;scale:.9;transition:opacity .15s ease-out,scale .15s ease-out,visibility 0s linear .15s}
.liquid-accordion-card{position:absolute;inset-inline-start:0;top:0;visibility:hidden;transition:visibility 0s linear var(--shrink)}
[data-open]>[data-glass-accordion-clip]>.liquid-accordion-card{position:relative;visibility:visible;transition-delay:0s}
.liquid-accordion-copy{opacity:0;translate:0 1rem;transition:opacity var(--copy-out) ease-out,translate var(--copy-out) ease-out}
[data-open]>[data-glass-accordion-clip]>.liquid-accordion-card>.liquid-accordion-copy{opacity:1;translate:0 0;transition-duration:var(--copy-in);transition-delay:var(--copy-wait)}
.liquid-accordion-tile{visibility:hidden;height:0;transition:visibility 0s linear var(--tile-shrink)}
[data-open]>.liquid-accordion-tile{visibility:visible;height:auto;transition-delay:0s}
.liquid-accordion-answer{opacity:0;filter:blur(2px);transition:opacity .3s cubic-bezier(.22,1,.36,1),filter .3s cubic-bezier(.22,1,.36,1)}
[data-open]>.liquid-accordion-tile>.liquid-accordion-answer{opacity:1;filter:none}
.liquid-accordion-actions{opacity:0;scale:.9;transition:opacity .15s ease-out,scale .15s ease-out}
.liquid-accordion-actions[data-shown]{opacity:1;scale:1;transition:opacity .15s ease-out,scale .25s ease-out}
@media(prefers-reduced-motion:reduce){
 .liquid-accordion-label,.liquid-accordion-card,.liquid-accordion-copy,.liquid-accordion-answer,.liquid-accordion-tile,.liquid-accordion-actions{transition:none!important;translate:none!important;scale:1!important;filter:none!important}
}
</style>
