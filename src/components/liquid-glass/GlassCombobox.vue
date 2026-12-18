<script lang="ts">
export type GlassComboboxValue = string | number
export interface GlassComboboxOption {
  value: GlassComboboxValue
  label: string
  disabled?: boolean
}
</script>

<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, onUpdated, shallowRef, useId, watch } from 'vue'
import { ComboboxAnchor, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxRoot, ComboboxTrigger } from './reka-bridge.js'
import { useFieldsetDisabled } from './controls/shared'

defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  options: readonly GlassComboboxOption[]
  id?: string
  label?: string
  defaultValue?: GlassComboboxValue | null
  /** Display label for a selected value that is not in an asynchronously filtered list. */
  valueLabel?: string
  name?: string
  form?: string
  required?: boolean
  disabled?: boolean
  placeholder?: string
  density?: 'default' | 'compact'
  filterMode?: 'local' | 'external'
  allowCustom?: boolean
  loading?: boolean
  emptyLabel?: string
  loadingLabel?: string
  triggerLabel?: string
  requiredLabel?: string
  createLabel?: (query: string) => string
}>(), {
  filterMode: 'local',
  emptyLabel: 'No results',
  loadingLabel: 'Loading…',
  triggerLabel: 'Show options',
  requiredLabel: 'Choose an option.',
})
const model = defineModel<GlassComboboxValue | null>()
const query = defineModel<string>('query', { default: '' })
const open = shallowRef(false)
const input = shallowRef<HTMLInputElement>()
const root = shallowRef<{ highlightFirstItem?: () => void }>()
const fieldsetDisabled = useFieldsetDisabled(input, true)
const generatedId = useId()
const fieldId = computed(() => props.id ?? generatedId)
const defaultValue = props.defaultValue ?? null
const value = computed(() => model.value === undefined ? defaultValue : model.value)
const initialValue = value.value
const rowKey = (val: GlassComboboxValue) => typeof val === 'number' ? 'n:' + val : 's:' + val
const optionMap = computed(() => new Map(props.options.map(option => [rowKey(option.value), option])))
const selected = computed(() => value.value === null ? undefined : optionMap.value.get(rowKey(value.value)))
const selectedLabel = computed(() => value.value === null ? '' : selected.value?.label ?? props.valueLabel ?? String(value.value))
const displayed = computed(() => open.value ? query.value : selectedLabel.value)
const normalized = (text: string) => text.trim().toLocaleLowerCase()
const rows = computed(() => {
  const term = normalized(query.value)
  return props.loading ? [] : [...optionMap.value.values()].filter(option =>
    props.filterMode === 'external' || !term || normalized(option.label).includes(term))
})
const custom = computed(() => {
  const text = query.value.trim()
  const term = normalized(text)
  if (!props.allowCustom || props.loading || !term || [...optionMap.value.values()].some(option =>
    (typeof option.value === 'string' && normalized(option.value) === term) || normalized(option.label) === term)
  ) return ''
  return text
})
const hasOptions = computed(() => !!rows.value.length || !!custom.value)
const compact = computed(() => props.density === 'compact')
const blocked = () => props.disabled || fieldsetDisabled.value || !!input.value?.matches(':disabled')
let composition = false
let inputEdit = 0

function focus(options?: FocusOptions) {
  input.value?.focus(options)
}
defineExpose({ focus, input })

function setOpen(next: boolean) {
  open.value = next && !blocked()
  if (!open.value && query.value !== '') query.value = ''
}

async function edit(text: string) {
  if (blocked() || composition) return
  if (!open.value) setOpen(true)
  query.value = text
  const version = ++inputEdit
  await nextTick()
  if (!open.value || inputEdit !== version) return
  const field = input.value
  if (!composition && field?.value === text && text !== displayed.value) field.value = displayed.value
  // Once the new results have rendered, the Reka listbox owns highlighting.
  root.value?.highlightFirstItem?.()
}

function choose(event: Event, next: GlassComboboxValue, disabled = false) {
  if (event.defaultPrevented) return
  event.preventDefault()
  if (blocked() || composition || disabled || props.loading) return
  model.value = next
  setOpen(false)
  focus({ preventScroll: true })
}

function guardInput(event: InputEvent) {
  if (composition || event.isComposing) event.stopImmediatePropagation()
}

function key(event: KeyboardEvent) {
  if (event.defaultPrevented) { event.stopImmediatePropagation(); return }
  const composing = composition || event.isComposing || event.keyCode === 229
  if (composing && ['Enter', 'Escape', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
    // Pass the key's default to the IME, not to the list or an ancestor dialog.
    event.stopImmediatePropagation()
    return
  }
  // Retain native caret navigation in the editable input.
  if (event.key === 'Home' || event.key === 'End') {
    event.stopImmediatePropagation()
    return
  }
  if (event.key !== 'Enter' || !open.value || event.ctrlKey || event.altKey || event.metaKey) return
  const activeId = input.value?.getAttribute('aria-activedescendant')
  const active = activeId ? input.value?.ownerDocument.getElementById(activeId) : undefined
  if (active && active.getAttribute('aria-disabled') !== 'true') return
  if (custom.value && !rows.value.some(option => !option.disabled)) choose(event, custom.value)
  else event.preventDefault() // An open empty/loading list must not submit the parent form.
}

watch(() => blocked(), disabled => { if (disabled) setOpen(false) })
watch([rows, custom], async () => {
  await nextTick()
  if (open.value && !composition && !input.value?.getAttribute('aria-activedescendant')) root.value?.highlightFirstItem?.()
})

function validity() {
  // The visible label is not the successful value. Empty-string options are
  // valid choices, so required validation intentionally checks selection.
  input.value?.setCustomValidity(props.required && value.value === null ? props.requiredLabel : '')
}
watch([value, () => props.required, () => props.requiredLabel], validity, { flush: 'post' })

let owner: HTMLFormElement | null | undefined
let resetTask: ReturnType<typeof setTimeout> | undefined
let resets: { event: Event; value: GlassComboboxValue | null }[] | undefined
function reset(event: Event) {
  if (event.defaultPrevented || event.target !== input.value?.form) return
  const snapshot = { event, value: value.value }
  if (resets) { resets.push(snapshot); return }
  resets = [snapshot]
  resetTask = setTimeout(async () => {
    const field = input.value
    const accepted = resets?.reverse().find(entry => !entry.event.defaultPrevented && entry.event.target === field?.form)
    resets = undefined
    if (!accepted || !field) return
    composition = false
    setOpen(false)
    if (accepted.value === value.value && value.value !== initialValue) model.value = initialValue
    await nextTick()
    if (field === input.value && field.form === accepted.event.target) field.value = displayed.value
  }, 0)
}
function bindForm() {
  const next = input.value?.form
  if (next === owner) return
  owner?.removeEventListener('reset', reset, true)
  owner = next
  owner?.addEventListener('reset', reset, true)
}
onMounted(() => { bindForm(); validity() })
onUpdated(bindForm)
onScopeDispose(() => {
  owner?.removeEventListener('reset', reset, true)
  clearTimeout(resetTask)
})
const itemClass = 'min-w-0 cursor-pointer rounded-lg px-3 py-2 wrap-anywhere outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-45 data-[highlighted]:bg-black/8 data-[state=checked]:font-semibold dark:data-[highlighted]:bg-white/12 forced-colors:data-[highlighted]:[outline:2px_solid_Highlight] forced-colors:data-[highlighted]:-outline-offset-2'
</script>

<template>
  <ComboboxRoot ref="root" :open="open" :model-value="value === null ? null : rowKey(value)"
    :disabled="disabled || fieldsetDisabled" ignore-filter :reset-search-term-on-blur="false" :reset-search-term-on-select="false"
    class="relative flex w-64 max-w-full flex-col gap-1.5" @update:open="setOpen">
    <label v-if="label" :for="fieldId" class="wrap-anywhere text-sm font-medium">{{ label }}</label>
    <ComboboxAnchor class="relative">
      <ComboboxInput as-child :model-value="displayed" @update:model-value="edit">
        <input ref="input" v-bind="$attrs" :id="fieldId" :placeholder="placeholder" :name="undefined"
          :form="form" :aria-required="required || undefined" type="text"
          :class="compact ? 'min-h-8 text-xs' : 'min-h-10 text-sm'"
          class="w-full min-w-0 rounded-xl border border-[var(--vitril-border,#a1a1aa)] bg-[var(--vitril-surface,var(--_bg,#fbfbfc))] py-1 ps-3 pe-10 text-[var(--vitril-text,var(--_text,#111114))] outline-none focus-visible:ring-2 focus-visible:ring-[var(--vitril-focus,#1b5bcc)] disabled:cursor-not-allowed disabled:opacity-45 dark:[--_bg:#202024] dark:[--_text:#f4f4f5]"
          @keydown.capture="key" @input.capture="guardInput" @compositionstart.capture="composition = true"
          @compositionend.capture="composition = false" />
      </ComboboxInput>
      <ComboboxTrigger :aria-label="triggerLabel"
        class="absolute inset-y-0 end-0 grid w-9 cursor-pointer place-items-center rounded-e-xl outline-none focus-visible:ring-2 focus-visible:ring-[var(--vitril-focus,#1b5bcc)] disabled:cursor-not-allowed disabled:opacity-45">
        <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" class="size-4">
          <path d="m4.5 6.25 3.5 3.5 3.5-3.5" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </ComboboxTrigger>
    </ComboboxAnchor>
    <input v-if="name && value !== null" type="hidden" :name="name" :value="value" :form="form" :disabled="disabled || selected?.disabled" />
    <!-- Keep the list in the root so Reka's accessibility and focus scope
         includes every option, including when this field is inside a dialog. -->
    <ComboboxContent position="popper" :side-offset="6" :collision-padding="8" hide-when-detached
      :aria-busy="loading || undefined" data-glass-skip
      :style="{ width: 'var(--reka-combobox-trigger-width)', maxHeight: 'min(16rem, var(--reka-combobox-content-available-height))' }"
      :class="compact ? 'text-xs' : 'text-sm'"
      class="z-50 overflow-y-auto overscroll-contain rounded-xl border border-[var(--vitril-border,#a1a1aa)] bg-[var(--vitril-surface,var(--_bg,#fbfbfc))] p-1 text-[var(--vitril-text,var(--_text,#111114))] shadow-lg dark:[--_bg:#202024] dark:[--_text:#f4f4f5]">
      <ComboboxItem v-for="option in rows" :key="rowKey(option.value)" :value="rowKey(option.value)"
        :disabled="option.disabled" :aria-label="option.label" :class="itemClass" @select="choose($event, option.value, option.disabled)">
        {{ option.label }}
      </ComboboxItem>
      <ComboboxItem v-if="custom" :key="'c:' + custom" :value="'c:' + custom"
        :class="itemClass" @select="choose($event, custom)">
        {{ createLabel ? createLabel(custom) : 'Use “' + custom + '”' }}
      </ComboboxItem>
      <div v-if="!hasOptions" role="presentation" class="px-3 py-2 wrap-anywhere opacity-70">
        {{ loading ? loadingLabel : emptyLabel }}
      </div>
    </ComboboxContent>
    <span role="status" class="sr-only">{{ open && !hasOptions ? (loading ? loadingLabel : emptyLabel) : '' }}</span>
  </ComboboxRoot>
</template>
