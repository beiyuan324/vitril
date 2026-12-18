<script setup lang="ts">
import { computed, useId } from 'vue'

const props = defineProps<{
  /** The id applied to the actual interactive element via the default slot. */
  id?: string
  label?: string
  description?: string
  error?: string
  required?: boolean
  invalid?: boolean
  /** Additional aria-describedby ids owned by the application. */
  describedBy?: string
  /** Announce subsequent error updates. Off by default. */
  announceErrors?: boolean
}>()
const slots = defineSlots<{
  default(props:{ attrs:{
    id:string
    'aria-labelledby':string
    'aria-describedby'?:string
    'aria-invalid'?:true
    required?:true
  }; invalid:boolean }): any
  label(): any
  description(): any
  error(): any
}>()
const base = useId()
const labelId = base+'-label'
const descriptionId = base+'-description'
const errorId = base+'-error'
const controlId = computed(() => props.id ?? base)
const hasError = () => Boolean(props.error || slots.error)
const hasDescription = () => Boolean(props.description || slots.description)
const invalid = () => Boolean(props.invalid || hasError())
function controlAttrs() {
  const descriptions = new Set(props.describedBy?.trim().split(/\s+/).filter(Boolean))
  if (hasDescription()) descriptions.add(descriptionId)
  if (hasError()) descriptions.add(errorId)
  return {
    id:controlId.value,
    'aria-labelledby':labelId,
    'aria-describedby':[...descriptions].join(' ') || undefined,
    'aria-invalid':invalid() ? true as const : undefined,
    required:props.required ? true as const : undefined,
  }
}
</script>
<template>
  <div data-slot="field" class="grid min-w-0 grid-cols-1 gap-1.5 text-sm dark:[--_text:#f3f3f5] dark:[--_muted:#b9b9c2] dark:[--_danger:#ffa2ba]">
    <label :id="labelId" :for="controlId" class="wrap-anywhere font-medium text-[var(--vitril-text,var(--_text,#0b0b0c))]">
      <slot name="label">{{label}}</slot><span v-if="required" aria-hidden="true" class="ml-1">*</span>
    </label>
    <slot :attrs="controlAttrs()" :invalid="invalid()" />
    <p v-if="hasDescription()" :id="descriptionId" class="wrap-anywhere text-[var(--vitril-text-muted,var(--_muted,#66666e))]">
      <slot name="description">{{description}}</slot>
    </p>
    <div :role="announceErrors ? 'status' : undefined" :aria-atomic="announceErrors ? true : undefined"
      :class="!hasError() && 'sr-only'" class="wrap-anywhere text-[var(--vitril-danger-text,var(--_danger,#b4234a))]">
      <p v-if="hasError()" :id="errorId"><slot name="error">{{error}}</slot></p>
    </div>
  </div>
</template>
