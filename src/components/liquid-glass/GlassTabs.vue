<script lang="ts">
const stripMeasures=new WeakMap<Element,()=>void>()
let stripObserver:ResizeObserver|undefined
let observedStrips=0
function observeStrip(element:HTMLElement,measure:()=>void){
  const resize=stripObserver??=new ResizeObserver(entries=>{
    for (const {target} of entries) stripMeasures.get(target)?.()
  })
  stripMeasures.set(element,measure)
  observedStrips++
  resize.observe(element)
  return ()=>{
    stripMeasures.delete(element)
    resize.unobserve(element)
    if (--observedStrips===0){resize.disconnect();stripObserver=undefined}
  }
}
</script>

<script setup lang="ts" generic="T extends string | number = string">
import { computed, nextTick, shallowRef, useAttrs, useId, watch } from 'vue'
import GlassLens from './GlassLens'
import { usesPerformanceGlass } from './render-budget'
defineOptions({ inheritAttrs: false })
const model = defineModel<T | null>({ default: null })
const props = withDefaults(defineProps<{
  options: readonly { value: T; label: string; count?: number; 'aria-label'?: string; disabled?: boolean }[];
  orientation?: 'horizontal'|'vertical'; name?: string; size?: 'sm'|'md'|'lg'; density?: 'default'|'compact'; highlightClassName?: string; renderGlass?:boolean;
}>(), {orientation:'horizontal', highlightClassName:'bg-white dark:bg-neutral-700',renderGlass:true})
const attrs = useAttrs()
const root = shallowRef<HTMLDivElement>()
const countId = useId()
const visualSize = computed(() => props.size ?? 'md')
const compact = computed(() => !props.size && props.density === 'compact')
const compactSize = 'gap-[var(--vitril-control-gap,.375rem)] px-[var(--vitril-control-padding-inline,.75rem)] text-[length:var(--vitril-control-font-size,.8125rem)] [&_svg]:size-3.5'
const sizes = {sm:'px-3 text-xs gap-1.5 [&_svg]:size-3.5',md:'px-3.5 text-[13px] gap-1.5 [&_svg]:size-4',lg:'px-4 text-sm gap-2 [&_svg]:size-4'}
const height = {sm:'h-7',md:'h-8',lg:'h-10'}
const minHeight = {sm:'min-h-7',md:'min-h-8',lg:'min-h-10'}
const stacked = {sm:'rounded-[18px]',md:'rounded-[20px]',lg:'rounded-[24px]'}
const vertical = computed(() => props.orientation === 'vertical')
const optical = computed(() => props.renderGlass && !usesPerformanceGlass())
const scrollable = computed(() => !vertical.value && !optical.value)
const overflows = shallowRef(false)
function measureOverflow(){
  const group=root.value
  overflows.value=!!group && scrollable.value && group.scrollWidth>group.clientWidth
  if(group && overflows.value)revealSelection(group)
}
watch([root,scrollable],([group,scrolls],_,cleanup)=>{
  measureOverflow()
  if (!group || !scrolls || typeof ResizeObserver!=='function') return
  cleanup(observeStrip(group,measureOverflow))
},{flush:'post'})
watch(()=>[visualSize.value,compact.value,...props.options.flatMap(o=>[o.label,o.count])],(sizing,previous)=>{
  // An inline options array can be rebuilt on every selection with no size change.
  if (sizing.length!==previous.length || sizing.some((value,index)=>value!==previous[index])) measureOverflow()
},{flush:'post'})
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
  if(!group.contains(focus)){
    if(scrollable.value)await nextTick(()=>revealSelection(group))
    return
  }
  await nextTick()
  if(!group.isConnected||(document.activeElement!==focus && document.activeElement!==document.body))return
  const stop=group.querySelector<HTMLElement>('[role=radio][tabindex="0"]')
  if (!stop || stop===document.activeElement) return
  stop.focus({preventScroll:!vertical.value})
  if (scrollable.value) reveal(group,stop)
})
function revealSelection(group:HTMLDivElement){
  const selected=group.querySelector<HTMLElement>('button[role=radio][aria-checked=true]')
  if(selected)reveal(group,selected)
}
function reveal(group:HTMLDivElement,stop:HTMLElement){
  if (!stop.matches('button[role=radio]') || !group.contains(stop) || group.scrollWidth<=group.clientWidth) return
  const bounds=group.getBoundingClientRect()
  const content=stop.getBoundingClientRect()
  const left=bounds.left+group.clientLeft+3,right=left+group.clientWidth-6
  const offset=content.left<left ? content.left-left : content.right>right ? content.right-right : 0
  // Scroll the strip, never the containing sheet or document.
  if (offset) group.scrollBy({left:offset,behavior:'instant'})
}
function key(e:KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return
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
  const value=enabled[index].value
  if (value===model.value && scrollable.value && root.value && document.activeElement instanceof HTMLElement){
    reveal(root.value,document.activeElement)
  }
  model.value=value
}
function down(e:PointerEvent) {
  if (optical.value || gesture || e.button !== 0 || !e.isPrimary) return
  silenceClick = false
  // In a strip that actually overflows, a horizontal touch pans the native
  // scroller instead of dragging the selection. Taps and mouse drag stay.
  if (e.pointerType==='touch' && scrollable.value && overflows.value) return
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
  if (!option || option.disabled || option.parentElement !== root.value) return
  // DOM datasets coerce numbers to strings. Keep the caller's value and
  // distinguish, for example, 0 from '0' and an empty-string option.
  const picked=props.options[Number(option.dataset.glassOptionIndex)]
  if (!picked || picked.disabled) return
  option.focus({preventScroll:true})
  model.value=picked.value
}
function clickOption(e:MouseEvent,value:T){
  if(e.detail&&silenceClick){silenceClick=false;return}
  model.value=value
}
function leave(){ if(!gesture?.active)gesture=null }
</script>
<template>
  <div v-bind="$attrs" ref="root" role="radiogroup" :aria-orientation="orientation" :data-vitril-density="compact ? 'compact' : undefined" data-glass-host
    :class="['relative isolate inline-flex gap-1 bg-black/[0.05] p-1 dark:bg-white/[0.08]',vertical ? 'flex-col items-stretch' : 'items-center',
      scrollable && ['max-w-full overflow-x-auto touch-pan-y',overflows && 'touch-pan-x'],
      !optical && vertical && 'touch-pan-x',
      !/(^|\s)!?rounded-/.test(String(attrs.class ?? '')) && (vertical ? stacked[visualSize] : 'rounded-full')]"
    @keydown="key" @pointerdown="down" @pointermove="move" @pointerup="end" @pointercancel="end" @pointerleave="leave" @lostpointercapture.self="end">
    <GlassLens v-if="optical" :value="model" :orientation="orientation" />
    <button v-for="(o,index) in options" :key="o.value" :data-value="o.value" :data-glass-option-index="index" role="radio" type="button"
      :aria-checked="o.value === model" :aria-label="o['aria-label']" :aria-describedby="o['aria-label'] && o.count !== undefined ? countId+'-'+index : undefined" :disabled="o.disabled" :tabindex="o.value === current ? 0 : -1"
      :class="['relative inline-flex cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 items-center justify-center rounded-full font-semibold outline-none select-none focus-visible:ring-2 focus-visible:ring-[#1669ce] dark:focus-visible:ring-[#3291FF] [&_svg]:shrink-0', compact ? compactSize : sizes[visualSize],
        scrollable ? ['max-w-full shrink-0 whitespace-normal [overflow-wrap:anywhere] forced-colors:focus-visible:outline-solid forced-colors:focus-visible:outline-2 forced-colors:focus-visible:outline-[color:Highlight]',compact ? 'min-h-[max(1.5rem,calc(var(--vitril-control-min-height,2rem)-.5rem))]' : minHeight[visualSize]] : ['whitespace-nowrap',compact ? 'h-[max(1.5rem,calc(var(--vitril-control-min-height,2rem)-.5rem))]' : height[visualSize]],
        optical && 'motion-safe:transition-colors motion-safe:duration-200 [[data-glass-moving]_&]:transition-none',
        o.value === model ? 'text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400' : 'text-neutral-600 enabled:hover:text-neutral-900 dark:text-neutral-400 dark:enabled:hover:text-white']" @click="clickOption($event,o.value)">
      <!-- Keep the lightweight box in layout across clicks. GlassLens still sees only the selected marker. -->
      <span v-if="!optical || o.value === model" aria-hidden="true"
        :data-glass-highlight="o.value === model ? '' : undefined"
        :class="['absolute inset-0 rounded-full forced-colors:outline-2 forced-colors:-outline-offset-2 [[data-glass-moving]_&]:opacity-0',o.value === model ? highlightClassName : 'invisible']" />
      <span class="relative z-20"><slot name="option" :option="o">{{o.label}}</slot></span>
      <span v-if="o.count !== undefined" :id="countId+'-'+index" class="relative z-20 shrink-0 rounded-full bg-current/10 px-1.5 text-[.85em] tabular-nums">{{o.count}}</span>
    </button>
    <input v-if="name && model !== null && model === current" type="hidden" :name="name" :value="model" />
  </div>
</template>
