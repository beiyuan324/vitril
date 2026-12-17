<script setup lang="ts">
import { computed, onScopeDispose, provide, shallowRef, useAttrs, useId, watch } from 'vue'
import GlassInput from './GlassInput.vue'
import { useFieldsetDisabled } from './controls/shared'
import { passwordInputOwner } from './password-input-owner'

defineOptions({inheritAttrs:false})
const attrs = useAttrs()
const model = defineModel<string>({default:''})
const props = withDefaults(defineProps<{
  id?:string
  /** Name of the reveal switch. State is conveyed by aria-pressed, not renaming. */
  revealLabel?:string
  disabled?:boolean
}>(),{revealLabel:'Show password'})
const base = useId()
const id = computed(() => props.id ?? base)
provide(passwordInputOwner, id)
const input = shallowRef<InstanceType<typeof GlassInput>>()
const revealed = shallowRef(false)
const field = computed(() => input.value?.input)
const grouped = useFieldsetDisabled(field)
const focus = (options?:FocusOptions) => input.value?.focus(options)
const hide = () => { revealed.value=false }
defineExpose({ focus, hide })

function focusOut(event:FocusEvent) {
  const next = event.relatedTarget
  if (!(next instanceof Node) || !(event.currentTarget as HTMLElement).contains(next)) hide()
}
function toggle() {
  if (!props.disabled && !input.value?.input?.matches(':disabled')) revealed.value = !revealed.value
}
watch(() => props.disabled || grouped.value, disabled => { if (disabled) hide() },{flush:'sync'})
// A reset can also be requested programmatically while the switch has focus.
// Listen only while revealed; remove the old subscription when hidden.
let resetOwner:HTMLFormElement|null|undefined
let resetTask:ReturnType<typeof setTimeout>|undefined
function maskAfterReset() {
  // GlassInput reads the native reset value in its capture listener's task.
  // Do not switch the element's type before it can synchronize that value.
  clearTimeout(resetTask)
  resetTask=setTimeout(hide,0)
}
watch(revealed,shown => {
  resetOwner?.removeEventListener('reset',maskAfterReset)
  resetOwner = shown ? input.value?.input?.form : undefined
  resetOwner?.addEventListener('reset',maskAfterReset)
},{flush:'sync'})
onScopeDispose(() => {
  clearTimeout(resetTask)
  resetOwner?.removeEventListener('reset',maskAfterReset)
})
</script>
<template>
  <div class="inline-flex min-w-0 max-w-full" @focusout="focusOut">
    <GlassInput ref="input" v-bind="attrs" :id="id" v-model="model" :type="revealed ? 'text' : 'password'"
      :disabled="disabled" :multiline="false" :clearable="false">
      <template v-if="$slots.start" #start><slot name="start" /></template>
      <template #end>
        <button type="button" :aria-controls="id" :aria-pressed="revealed" :aria-label="revealLabel"
          :disabled="disabled"
          class="grid size-8 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[var(--vitril-focus,#1b5bcc)] disabled:cursor-not-allowed disabled:opacity-40"
          @click="toggle">
          <slot name="icon" :revealed="revealed">
            <svg aria-hidden="true" class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/>
              <circle cx="12" cy="12" r="2.5"/>
              <path v-if="revealed" d="M3 3l18 18"/>
            </svg>
          </slot>
        </button>
      </template>
    </GlassInput>
  </div>
</template>
