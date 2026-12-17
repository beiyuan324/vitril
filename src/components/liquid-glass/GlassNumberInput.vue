<script setup lang="ts">
import { nextTick, onMounted, onScopeDispose, onUpdated, shallowRef, watch } from 'vue'

defineOptions({inheritAttrs:false})
const model = defineModel<number|null>({default:null})
const props = withDefaults(defineProps<{
  min?:number
  max?:number
  step?:number|'any'
  /** Clamp to the supplied min/max on blur. Off: use native validity. */
  clampOnBlur?:boolean
}>(),{step:'any'})
const input = shallowRef<HTMLInputElement>()
const format = (value:number|null) => typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
const initial = model.value
const draft = shallowRef(format(initial))
defineExpose({input,focus:(options?:FocusOptions) => input.value?.focus(options)})

type Edit = { value:number|null; text:string }
let pending:Edit|undefined
let composing = false
const writable = (field:HTMLInputElement) => !field.readOnly && !field.matches(':disabled')
function renderApproved() {
  const text = format(model.value)
  draft.value = text
  if (input.value && input.value.value !== text) input.value.value = text
}
watch(model,value => {
  // Draft spelling (e.g. trailing zero) does not have to change when the
  // parent accepts the value. An unrelated external update owns the field.
  if (pending?.value !== value) renderApproved()
})
async function propose(field:HTMLInputElement,value:number|null) {
  draft.value = field.value
  if (pending?.value === value || model.value === value) return
  const edit = {value,text:field.value}
  pending = edit
  model.value = value
  await nextTick()
  if (pending !== edit) return
  pending = undefined
  if (model.value !== value && field === input.value && field.value === edit.text) renderApproved()
}
function read(field:HTMLInputElement,event?:InputEvent) {
  if (!writable(field)) return
  draft.value = field.value
  // Number inputs can expose value="" during incomplete edits or a native
  // composition. badInput distinguishes these from deliberate clearing.
  if (composing || event?.isComposing || field.validity.badInput) return
  const number = field.valueAsNumber
  if (Number.isFinite(number)) void propose(field,number)
  else if (field.value === '') void propose(field,null)
}
function finish(event:CompositionEvent) {
  composing=false
  read(event.currentTarget as HTMLInputElement)
}
function clamp(event:FocusEvent) {
  const field = event.currentTarget as HTMLInputElement
  const value = field.valueAsNumber
  if (!props.clampOnBlur || !writable(field) || composing || !Number.isFinite(value)) return
  let next = value
  if (field.validity.rangeUnderflow) next=Number(field.min)
  if (field.validity.rangeOverflow) next=Number(field.max)
  if (value !== next) {
    field.value = String(next)
    // Blur normalization is a user edit: native listeners and v-model see
    // the same value. Do not manufacture another change event.
    field.dispatchEvent(new Event('input',{bubbles:true,composed:true}))
  }
}

let owner:HTMLFormElement|null|undefined
let resetTask:ReturnType<typeof setTimeout>|undefined
let resets:{event:Event;before:number|null}[]|undefined
function reset(event:Event) {
  const field = input.value
  if (event.defaultPrevented || !field || event.target !== field.form) return
  const entry = {event,before:model.value}
  if (resets) { resets.push(entry); return }
  resets=[entry]
  resetTask = setTimeout(async () => {
    const approved = resets?.reverse().find(({event}) => !event.defaultPrevented && event.target === field.form)
    resets=undefined
    if (!approved || field !== input.value) return
    pending=undefined
    composing=false
    if (approved.before === model.value && model.value !== initial) {
      model.value=initial
      await nextTick()
    }
    if (field === input.value && field.form === approved.event.target) renderApproved()
  },0)
}
function bind() {
  const next = input.value?.form
  if (next === owner) return
  owner?.removeEventListener('reset',reset,true)
  owner=next
  owner?.addEventListener('reset',reset,true)
}
onMounted(bind)
onUpdated(bind)
onScopeDispose(() => {
  owner?.removeEventListener('reset',reset,true)
  clearTimeout(resetTask)
})
</script>
<template>
  <input inputmode="decimal" v-bind="$attrs" ref="input" type="number" :min="min" :max="max" :step="step" :value="draft"
    class="vitril-number-input inline-block min-w-0 max-w-full rounded-lg border border-[var(--vitril-border,var(--_border,#d1d5db))] bg-[var(--vitril-surface,var(--_surface,#fbfbfc))] px-[var(--vitril-control-padding-inline,.75rem)] py-1.5 text-[length:var(--vitril-control-font-size,.875rem)] text-[var(--vitril-text,var(--_text,#0b0b0c))] min-h-[var(--vitril-control-min-height,2.25rem)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--vitril-focus,#1b5bcc)] disabled:cursor-not-allowed disabled:opacity-40 dark:[--_surface:#202024] dark:[--_border:#414148] dark:[--_text:#f3f3f5]"
    @input="event => read(event.currentTarget as HTMLInputElement,event as InputEvent)"
    @compositionstart="composing=true" @compositionend="finish" @blur="clamp" />
</template>
<style scoped>
/* Keep the keyboard target large enough without changing the desktop
   density or replacing the native number input and its editing semantics. */
@media (pointer: coarse) {
  .vitril-number-input {
    min-height: max(44px, var(--vitril-control-min-height, 2.25rem));
    font-size: max(16px, var(--vitril-control-font-size, .875rem));
  }
}
</style>
