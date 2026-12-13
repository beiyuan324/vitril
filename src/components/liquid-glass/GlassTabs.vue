<script setup lang="ts">
import { computed, nextTick, shallowRef, useAttrs } from 'vue'
import GlassLens from './GlassLens'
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
const current = computed(() => props.options.find((one) => one.value === model.value && !one.disabled)?.value ?? props.options.find((one) => !one.disabled)?.value)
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
  void nextTick(() => root.value?.querySelector<HTMLElement>('[role=radio][tabindex="0"]')?.focus())
}
</script>
<template>
  <div v-bind="$attrs" ref="root" role="radiogroup" :aria-orientation="orientation" data-glass-host
    :class="['relative isolate inline-flex gap-1 bg-black/[0.05] p-1 dark:bg-white/[0.08]',vertical ? 'flex-col items-stretch' : 'items-center',
      !/(^|\s)!?rounded-/.test(String(attrs.class ?? '')) && (vertical ? stacked[size] : 'rounded-full')]" @keydown="key">
    <GlassLens v-if="renderGlass" :value="model" :orientation="orientation" />
    <button v-for="o in options" :key="o.value" :data-value="o.value" role="radio" type="button"
      :aria-checked="o.value === model" :aria-label="o['aria-label']" :disabled="o.disabled" :tabindex="o.value === current ? 0 : -1"
      :class="['relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0', sizes[size],
        o.value === model ? 'text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400' : 'text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white']" @click="model=o.value">
      <span v-if="o.value === model" aria-hidden="true" data-glass-highlight :class="['absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0',highlightClassName]" />
      <span class="relative z-20"><slot name="option" :option="o">{{o.label}}</slot></span>
    </button>
    <input v-if="name && model !== null" type="hidden" :name="name" :value="model" />
  </div>
</template>
