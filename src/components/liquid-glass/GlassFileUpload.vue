<script lang="ts">
export type GlassFileRejectionReason = 'type' | 'size' | 'count'
export type GlassFileSelection = {
  accepted: File[]
  rejected: { file: File; reason: GlassFileRejectionReason }[]
}
</script>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'

const props = defineProps<{
  label: string
  description?: string
  accept?: string
  multiple?: boolean
  maxBytes?: number
  maxFiles?: number
  disabled?: boolean
  drop?: boolean
  density?: 'default' | 'compact'
}>()
const emit = defineEmits<{ select: [selection: GlassFileSelection] }>()
const id = useId()
const input = ref<HTMLInputElement>()
const selectors = computed(() => (props.accept ?? '').toLowerCase().split(',').map(token => token.trim()).filter(token =>
  /^\.[^\s,]+$/.test(token) || /^[a-z0-9!#$&^_.+-]+\/(?:[a-z0-9!#$&^_.+-]+|\*)$/.test(token),
))

function isDisabled() {
  // :disabled also covers a disabled ancestor fieldset.
  return props.disabled || input.value?.matches(':disabled')
}
function choose(files: FileList, dropped = false) {
  if (isDisabled() || files.length === 0) return
  const accepted: File[] = []
  const rejected: GlassFileSelection['rejected'] = []
  const maximum = props.maxFiles !== undefined && Number.isFinite(props.maxFiles)
    ? Math.max(0, Math.floor(props.maxFiles))
    : Infinity
  const count = props.multiple ? maximum : Math.min(1, maximum)
  for (const file of files) {
    const type = file.type.toLowerCase()
    const name = file.name.toLowerCase()
    const allowed = !selectors.value.length || selectors.value.some(token => token.startsWith('.')
      ? name.endsWith(token)
      : token.endsWith('/*') ? type.startsWith(token.slice(0, -1)) : type === token)
    if (!allowed) rejected.push({ file, reason: 'type' })
    else if (props.maxBytes !== undefined && Number.isFinite(props.maxBytes) &&
      props.maxBytes >= 0 && file.size > props.maxBytes) rejected.push({ file, reason: 'size' })
    else if (accepted.length >= count) rejected.push({ file, reason: 'count' })
    else accepted.push(file)
  }
  if ((dropped || rejected.length) && input.value) {
    const selection = new DataTransfer()
    for (const file of accepted) selection.items.add(file)
    input.value.files = selection.files
  }
  emit('select', { accepted, rejected })
}
let previousFiles: FileList | null = null
function beginSelection(event: MouseEvent) {
  const field = event.currentTarget as HTMLInputElement
  if (!field.files?.length) return
  const snapshot = new DataTransfer()
  for (const file of field.files) snapshot.items.add(file)
  previousFiles = snapshot.files
  field.value = ''
}
function cancelSelection() {
  if (input.value && previousFiles) input.value.files = previousFiles
  previousFiles = null
}
function onChange(event: Event) {
  previousFiles = null
  const field = event.currentTarget as HTMLInputElement
  if (field.files) choose(field.files)
}
function onDrag(event: DragEvent) {
  const transfer = event.dataTransfer
  if (!props.drop || !transfer?.types.includes('Files')) return
  event.preventDefault()
  transfer.dropEffect = isDisabled() ? 'none' : 'copy'
}
function onDrop(event: DragEvent) {
  const transfer = event.dataTransfer
  if (!props.drop || !transfer?.types.includes('Files')) return
  event.preventDefault()
  if (transfer.files) choose(transfer.files, true)
}
function clear() {
  previousFiles = null
  if (input.value) input.value.value = ''
}
defineExpose({ clear, focus: () => input.value?.focus() })
</script>

<template>
  <div class="vitril-file" :data-density="density" @dragover="onDrag" @drop="onDrop">
    <label :for="id" class="vitril-file__label">{{ label }}</label>
    <div v-if="description" :id="id + '-description'" class="vitril-file__description">{{ description }}</div>
    <input
      :id="id"
      ref="input"
      class="vitril-file__input"
      type="file"
      :accept="accept"
      :multiple="multiple"
      :disabled="disabled"
      :aria-describedby="description ? id + '-description' : undefined"
      @click="beginSelection"
      @cancel="cancelSelection"
      @change="onChange"
    >
  </div>
</template>

<style scoped>
/* Source-only consumers may not import the packaged design tokens. A
   namespaced inherited fallback still follows their nearest density scope. */
:global(:where([data-vitril-density=default])) { --_vitril-file-scope-min-height: 2.5rem; }
:global(:where([data-vitril-density=compact])) { --_vitril-file-scope-min-height: 2rem; }
.vitril-file {
  display: grid;
  gap: .35rem;
  min-inline-size: 0;
  color: var(--vitril-text, inherit);
}
.vitril-file__description { color: var(--vitril-text-muted, inherit); }
.vitril-file__input {
  min-inline-size: 0;
  max-inline-size: 100%;
  min-block-size: var(--vitril-control-min-height, var(--_vitril-file-scope-min-height, 2.5rem));
  font: inherit;
  color: inherit;
}
.vitril-file__input::file-selector-button {
  box-sizing: border-box;
  min-block-size: inherit;
  margin-inline-end: .5rem;
  padding: .35em .6em;
  border: 1px solid var(--vitril-border, currentColor);
  border-radius: var(--vitril-radius, .375rem);
  background: var(--vitril-surface, transparent);
  font: inherit;
  color: inherit;
  cursor: pointer;
}
.vitril-file[data-density=default] .vitril-file__input { min-block-size: var(--vitril-control-default-min-height, 2.5rem); }
.vitril-file[data-density=compact] .vitril-file__input { min-block-size: var(--vitril-control-compact-min-height, 2rem); }
.vitril-file__input:disabled::file-selector-button { cursor: default; }
.vitril-file__input:focus-visible { outline: 2px solid var(--vitril-focus, currentColor); outline-offset: 2px; }
@media (forced-colors: active) {
  .vitril-file__input:focus-visible { outline-color: Highlight; }
}
</style>
