<script setup lang="ts" generic="T extends string | number = string">
import { computed, nextTick, onMounted, onScopeDispose, onUpdated, shallowRef, useId, watch, type HTMLAttributes } from 'vue'
import { SelectContent, SelectItem, SelectItemText, SelectPortal, SelectRoot, SelectTrigger, SelectValue, SelectViewport } from './reka-bridge.js'
import type { GlassTempo } from './engine'
import { usePopupItemFocus } from './popup-item-focus'
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup, usePopupPresence } from './glass-popup'

const model = defineModel<T|null>()
const props = defineProps<{
 hideLabel?:boolean;label:string; options:readonly {value:T;label:string;disabled?:boolean}[]; defaultValue?:T|null;
 density?:'default'|'compact';
 placeholder?:string;disabled?:boolean;name?:string;tempo?:GlassTempo;class?:HTMLAttributes['class']
}>()
// Reka reserves the empty string for clearing. Keep raw values for v-model
// and native form fields; only the portal uses these nonempty, typed keys.
const optionKey = (value:T) => typeof value === 'number' ? 'n:'+value : 's:'+value
const compact = computed(() => props.density === 'compact')
const open = shallowRef(false)
const {present,state} = usePopupPresence(open)
const popup=useGlassPopup({matchWidth:true,tempo:() => props.tempo})
const id=useId()
const initial = props.defaultValue ?? null
const selected = () => model.value === undefined ? initial : model.value
const startingValue = selected()
const chosen = computed(() => props.options.find(x => x.value === selected()))
const native = shallowRef<HTMLSelectElement>()
const field = shallowRef<HTMLDivElement>()
// The hidden select only contains the current option. Its default action
// cannot recover the original value, so follow the owning form's reset.
const formOwner = () => props.name ? field.value?.closest('form') ?? null : null
let owner: HTMLFormElement | null = null
let resetTask: ReturnType<typeof setTimeout> | undefined
let resets: {event:Event;before:T|null|undefined}[] | undefined
function reset(event: Event) {
  if (event.defaultPrevented || event.target !== formOwner()) return
  const entry = {event,before:model.value}
  if (resets) { resets.push(entry); return }
  resets = [entry]
  // Later listeners may veto the reset or set their own controlled value.
  resetTask = setTimeout(() => {
    const form = formOwner()
    const accepted = resets?.reverse().find(entry => !entry.event.defaultPrevented && entry.event.target === form)
    resets = undefined
    if (accepted && accepted.before === model.value && selected() !== startingValue) model.value = startingValue
  },0)
}
function bindReset() {
  const next = formOwner()
  if (next === owner) return
  owner?.removeEventListener('reset',reset,true)
  owner = next
  owner?.addEventListener('reset',reset,true)
}
onMounted(bindReset)
onUpdated(bindReset)
onScopeDispose(() => {
  owner?.removeEventListener('reset',reset,true)
  clearTimeout(resetTask)
})
// A fieldset disables the real button (except in its first legend), but
// not pointer events or choices portaled outside the disabled subtree.
function blocked() {
  return props.disabled || !!field.value?.querySelector('button:disabled')
}
function setOpen(next:boolean) {
  open.value = next && !blocked()
}
watch(open, (active, _, cleanup) => {
  const host = field.value
  if (!active || !host) return
  let group = host.closest('fieldset')
  if (!group) return
  const observer = new MutationObserver(records => {
    if (blocked() || records.some(r => !r.target.contains(host))) open.value = false
  })
  // Watch only this ancestor path, up to the outermost fieldset. Moving
  // a wrapper out of the form must also release the old group observers.
  for (let node = host.parentElement; node && group; node = node.parentElement) {
    if (node === group) {
      observer.observe(group, {attributes:true, attributeFilter:['disabled'], childList:true})
      group = group.parentElement?.closest('fieldset') ?? null
    } else observer.observe(node, {childList:true})
  }
  cleanup(() => observer.disconnect())
}, {flush:'sync'})
async function choose(key: unknown) {
  if (blocked()) return
  const option = props.options.find(o => optionKey(o.value) === key)
  if (!option || option.disabled) return
  const value = option.value
  const previous = chosen.value?.value
  model.value = value
  if (!props.name || previous === value) return
  await nextTick()
  // Bubble once, after the parent has accepted the new selection and the
  // form can read it. A rejected controlled update is not a change.
  if (native.value?.form && !native.value.matches(':disabled') && chosen.value?.value === value)
    native.value.dispatchEvent(new Event('change', {bubbles:true}))
}
const listId = usePopupItemFocus(open, () => props.options)
watch(() => props.disabled, disabled => { if (disabled) open.value = false })
function focusEmpty() {
  if (open.value && !props.options.some(option => !option.disabled))
    document.getElementById(listId)?.closest<HTMLElement>('[role=listbox]')?.focus({preventScroll:true})
}
</script>
<template>
  <SelectRoot :model-value="chosen ? optionKey(chosen.value) : null" :disabled="disabled" :open="open" @update:open="setOpen" @update:model-value="choose">
    <div ref="field" class="flex w-64 max-w-full min-w-0 flex-col gap-2" :class="props.class">
      <span :id="id" :class="hideLabel ? 'sr-only' : 'wrap-anywhere text-sm font-medium text-neutral-900 dark:text-white'">{{label}}</span>
      <SelectTrigger :aria-labelledby="id" data-glass-host :data-vitril-implicit-size="density === undefined ? 'select' : undefined"
        :class="compact ? 'h-9 pr-3 pl-3.5 text-sm' : 'h-12 pr-4 pl-5 text-[15px]'"
        class="flex w-full min-w-0 cursor-pointer items-center justify-between rounded-full border border-black/10 bg-white/60 font-medium text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900">
        <GlassPopupAnchor :popup="popup" />
        <SelectValue class="min-w-0 truncate text-start" :placeholder="placeholder">{{chosen?.label ?? placeholder}}</SelectValue>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="size-4 shrink-0 opacity-60"><path d="m6 9 6 6 6-6" /></svg>
      </SelectTrigger>
      <!-- Keep one successful form option, not a second copy of a long list.
           The portaled options are deliberately unmounted while closed. -->
      <select v-if="name && chosen" ref="native" hidden tabindex="-1" :name="name" :disabled="disabled || chosen.disabled">
        <option :value="chosen.value">{{chosen.label}}</option>
      </select>
    </div>
    <SelectPortal v-if="present">
      <SelectContent position="popper" :side-offset="12" :collision-padding="8" prioritize-position sticky="always" data-glass-popup data-glass-skip v-bind="state"
        :class="compact ? 'p-1 text-sm' : 'p-1.5 text-[15px]'"
        class="relative z-50 flex max-h-[calc(100dvh-16px)] flex-col rounded-3xl text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900"
        :style="{width:'var(--reka-select-trigger-width)'}">
        <GlassPopupSurface :popup="popup" />
        <SelectViewport :id="listId" @vue:mounted="focusEmpty" data-glass-list class="max-h-72 min-h-0 overflow-y-auto rounded-[18px] outline-none">
          <SelectItem v-for="(o,i) in options" :key="optionKey(o.value)" :value="optionKey(o.value)" :disabled="o.disabled" :style="{'--glass-i':i}"
            :class="compact ? 'min-h-8 px-3 pointer-coarse:min-h-[max(2rem,44px)]' : 'min-h-10 px-3.5 pointer-coarse:min-h-[max(2.5rem,44px)]'"
            class="relative flex cursor-pointer items-center rounded-2xl py-1 font-medium outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-black/8 data-[state=checked]:font-semibold dark:data-[highlighted]:bg-white/12 forced-colors:data-[highlighted]:[outline:2px_solid_Highlight] forced-colors:data-[highlighted]:-outline-offset-2">
            <SelectItemText class="min-w-0 wrap-anywhere">{{o.label}}</SelectItemText>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>

<style>
@layer glass-workbench {
  :where([data-vitril-density=compact]) {
    --_vitril-scope-select-height: calc(var(--vitril-control-min-height, 2rem) + .25rem);
    --_vitril-scope-select-padding-end: .75rem;
    --_vitril-scope-select-padding-start: .875rem;
  }
  :where([data-vitril-density=default]) {
    --_vitril-scope-select-height: initial;
    --_vitril-scope-select-padding-end: initial;
    --_vitril-scope-select-padding-start: initial;
  }
  :where([data-vitril-implicit-size="select"]) {
    height: var(--_vitril-scope-select-height, revert-layer);
    padding-right: var(--_vitril-scope-select-padding-end, revert-layer);
    padding-left: var(--_vitril-scope-select-padding-start, revert-layer);
  }
}
</style>
