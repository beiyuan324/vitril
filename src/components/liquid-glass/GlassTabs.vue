<script setup lang="ts">
import { computed, nextTick, shallowRef, useAttrs, watch } from 'vue'
import GlassLens from './GlassLens'
import { usesPerformanceGlass } from './render-budget'
defineOptions({ inheritAttrs: false })
const model = defineModel<string | null>({ default: null })
const props = withDefaults(defineProps<{
  options: readonly { value: string; label: string; 'aria-label'?: string; disabled?: boolean }[];
  orientation?: 'horizontal'|'vertical'; name?: string; size?: 'sm'|'md'|'lg'; highlightClassName?: string; renderGlass?:boolean;
}>(), {orientation:'horizontal', size:'md', highlightClassName:'bg-white dark:bg-neutral-700',renderGlass:true})
const attrs = useAttrs()
const root = shallowRef<HTMLDivElement>()
const sizes = {sm:'h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5',md:'h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4',lg:'h-10 px-4 text-sm gap-2 [&_svg]:size-4'}
const stacked = {sm:'rounded-[18px]',md:'rounded-[20px]',lg:'rounded-[24px]'}
const vertical = computed(() => props.orientation === 'vertical')
const optical = computed(() => props.renderGlass && !usesPerformanceGlass())
let gesture: { id:number; x:number; y:number; active:boolean } | null = null
let silenceClick = false
const current = computed(() => props.options.find((one) => one.value === model.value && !one.disabled)?.value ?? props.options.find((one) => !one.disabled)?.value)
// A keyed button can lose focus even when it only moves. Capture ownership
// before patching and avoid moving focus back from another control.
watch([current,vertical,()=>props.options.map(o=>[o.value,!!o.disabled] as const)],async ([value,axis,items],[prev,wasVertical,old])=>{
  if(value===prev && axis===wasVertical && items.length===old.length &&
    items.every(([v,d],i)=>v===old[i][0]&&d===old[i][1]))return
  const group=root.value
  if(!group)return
  // A release over a reordered strip must not select the new occupant.
  if(gesture){
    const {id}=gesture
    gesture=null
    silenceClick=true
    if(group.hasPointerCapture(id))group.releasePointerCapture(id)
  }
  const focus=document.activeElement
  if(!group.contains(focus))return
  await nextTick()
  if(!group.isConnected||(document.activeElement!==focus && document.activeElement!==document.body))return
  const stop=group.querySelector<HTMLElement>('[role=radio][tabindex="0"]')
  if(stop && stop!==document.activeElement)stop.focus({preventScroll:true})
})
function key(e:KeyboardEvent) {
  const prev = vertical.value ? 'ArrowUp' : 'ArrowLeft'
  const next = vertical.value ? 'ArrowDown' : 'ArrowRight'
  if (![prev,next,'Home','End'].includes(e.key)) return
  const enabled = props.options.filter(o => !o.disabled)
  if (!enabled.length) return
  e.preventDefault()
  const n = Math.max(0, enabled.findIndex(o => o.value === current.value))
  const rtl = !vertical.value && root.value && getComputedStyle(root.value).direction === 'rtl'
  const move = (e.key === next ? 1 : -1) * (rtl ? -1 : 1)
  const index = e.key === 'Home' ? 0 : e.key === 'End' ? enabled.length-1 : (n + move + enabled.length) % enabled.length
  model.value = enabled[index].value
}
function down(e:PointerEvent) {
  if (optical.value || gesture || e.button !== 0 || !e.isPrimary) return
  silenceClick = false
  const start = (e.target as Element)?.closest<HTMLButtonElement>('button[role=radio]')
  if (start && !start.disabled) gesture = {id:e.pointerId,x:e.clientX,y:e.clientY,active:false}
}
function move(e:PointerEvent) {
  if (!gesture || gesture.id !== e.pointerId || gesture.active) return
  const dx=Math.abs(e.clientX-gesture.x),dy=Math.abs(e.clientY-gesture.y)
  const [along,across]=vertical.value?[dy,dx]:[dx,dy]
  if(across>8&&across>along) { gesture=null; return }
  if(along>8&&along>across){
    gesture.active=true
    root.value?.setPointerCapture(e.pointerId)
  }
}
// Touch starts with implicit capture on the label. During handoff its
// lostpointercapture bubbles; only a loss on the group itself ends the drag.
function end(e:PointerEvent) {
  if (!gesture || gesture.id !== e.pointerId) return
  const active=gesture.active
  gesture=null
  if(!active||e.type!=='pointerup')return
  silenceClick=true
  const option=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLButtonElement>('button[role=radio]')
  if(!option||option.disabled||!root.value?.contains(option)||!option.dataset.value)return
  option.focus({preventScroll:true})
  model.value=option.dataset.value
}
function clickOption(e:MouseEvent,value:string){
  if(e.detail&&silenceClick){silenceClick=false;return}
  model.value=value
}
function leave(){ if(!gesture?.active)gesture=null }
</script>
<template>
  <div v-bind="$attrs" ref="root" role="radiogroup" :aria-orientation="orientation" data-glass-host
    :class="['relative isolate inline-flex gap-1 bg-black/[0.05] p-1 dark:bg-white/[0.08]',vertical ? 'flex-col items-stretch' : 'items-center',
      !optical && (vertical ? 'touch-pan-x' : 'touch-pan-y'),
      !/(^|\s)!?rounded-/.test(String(attrs.class ?? '')) && (vertical ? stacked[size] : 'rounded-full')]"
    @keydown="key" @pointerdown="down" @pointermove="move" @pointerup="end" @pointercancel="end" @pointerleave="leave" @lostpointercapture.self="end">
    <GlassLens v-if="optical" :value="model" :orientation="orientation" />
    <button v-for="o in options" :key="o.value" :data-value="o.value" role="radio" type="button"
      :aria-checked="o.value === model" :aria-label="o['aria-label']" :disabled="o.disabled" :tabindex="o.value === current ? 0 : -1"
      :class="['relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0', sizes[size],
        optical && 'motion-safe:transition-colors motion-safe:duration-200 [[data-glass-moving]_&]:transition-none',
        o.value === model ? 'text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400' : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white']" @click="clickOption($event,o.value)">
      <!-- Keep the lightweight box in layout across clicks. GlassLens still sees only the selected marker. -->
      <span v-if="!optical || o.value === model" aria-hidden="true"
        :data-glass-highlight="o.value === model ? '' : undefined"
        :class="['absolute inset-0 rounded-full forced-colors:outline-2 forced-colors:-outline-offset-2 [[data-glass-moving]_&]:opacity-0',o.value === model ? highlightClassName : 'invisible']" />
      <span class="relative z-20"><slot name="option" :option="o">{{o.label}}</slot></span>
    </button>
    <input v-if="name && model !== null && model === current" type="hidden" :name="name" :value="model" />
  </div>
</template>
