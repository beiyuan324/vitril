<script setup lang="ts">
import { onScopeDispose, ref, watch } from 'vue'
import GlassButton from './GlassButton.vue'
import GlassDialog from './GlassDialog.vue'

const props = withDefaults(defineProps<{
  title: string
  description: string
  trigger?: string
  showTrigger?: boolean
  confirmLabel: string
  cancelLabel: string
  confirmAction: () => void | boolean | Promise<void | boolean>
  variant?: 'primary' | 'danger'
  maxWidth?: string
  pendingLabel?: string
  errorLabel?: string
}>(), {
  showTrigger: true,
  variant: 'primary',
  errorLabel: 'Could not complete the action. Try again.',
})
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ confirmError: [error: unknown] }>()
const cancelControl = ref<InstanceType<typeof GlassButton>>()
const actionKey = ref(0)
const pending = ref(false)
const failed = ref(false)
let opening = 0

watch(open, visible => {
  if (visible) actionKey.value++
  opening++
  pending.value = false
  failed.value = false
}, { flush: 'sync' })
onScopeDispose(() => { opening++ })

function focusCancel(event: Event) {
  const el = cancelControl.value?.$el
  if (el instanceof HTMLElement) {
    event.preventDefault()
    const pane = el.closest('[role="alertdialog"]')
    const title = pane?.querySelector<HTMLElement>('[data-vitril-text-role="title"]')
    const scroll = title?.parentElement
    if (title && scroll && scroll.scrollHeight > scroll.clientHeight) {
      title.tabIndex = -1
      title.focus()
    } else el.focus()
  }
}

function cancel(close: () => void) {
  if (!pending.value) close()
}

async function confirm(close: () => void) {
  if (pending.value || !open.value) return
  const current = opening
  pending.value = true
  failed.value = false
  try {
    const accepted = await props.confirmAction()
    // Parent-controlled close/reopen or unmount invalidates the old action's
    // completion; it may not dismiss, disable or show errors in a new dialog.
    if (current === opening && open.value && accepted !== false) close()
  } catch (error) {
    if (current === opening && open.value) {
      failed.value = true
      emit('confirmError', error)
    }
  } finally {
    if (current === opening) pending.value = false
  }
}
</script>

<template>
  <GlassDialog v-model:open="open" alert :trigger="trigger ?? title" :show-trigger="showTrigger"
    :title="title" :description="description" :max-width="maxWidth" :close-on-escape="!pending"
    :close-on-outside="false" @open-auto-focus="focusCancel">
    <template v-if="$slots.trigger" #trigger><slot name="trigger" /></template>
    <template #footer="{ close }">
      <div class="flex w-full min-w-0 flex-wrap justify-end gap-2.5 [&>button]:max-w-full [&>button]:h-auto! [&>button]:min-h-[var(--vitril-control-min-height,2.5rem)] [&>button]:py-1 [&>button]:whitespace-normal! [&>button]:wrap-anywhere">
        <p v-if="failed" role="alert" class="w-full wrap-anywhere border-s-2 border-[var(--vitril-danger,#b4234a)] ps-2 text-sm">
          {{ errorLabel }}
        </p>
        <GlassButton variant="ghost" ref="cancelControl" :disabled="pending"
          @click="cancel(close)">{{ cancelLabel }}</GlassButton>
        <!-- Reuse the focus-preserving busy/disabled behavior of GlassButton.
             A new opening cannot inherit the previous button's busy state. -->
        <GlassButton :key="actionKey" :variant="variant" :action="() => confirm(close)">
          {{ pending ? pendingLabel ?? confirmLabel : confirmLabel }}
        </GlassButton>
      </div>
    </template>
  </GlassDialog>
</template>
