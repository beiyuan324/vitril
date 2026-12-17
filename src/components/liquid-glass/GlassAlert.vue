<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  variant?: 'info' | 'success' | 'warning' | 'danger'
  /** Announce subsequent text updates only when explicitly requested. */
  announce?: 'off' | 'polite' | 'assertive'
}>(),{variant:'info',announce:'off'})
</script>
<template>
  <div :data-variant="variant"
    class="alert-frame flex min-w-0 flex-wrap items-start gap-3 rounded-xl border border-[var(--vitril-border,var(--_border,#d1d5db))] bg-[var(--vitril-surface,var(--_surface,#fbfbfc))] p-3 text-sm text-[var(--vitril-text,var(--_text,#0b0b0c))] dark:[--_border:#414148] dark:[--_surface:#202024] dark:[--_text:#f3f3f5] dark:[--_muted:#b9b9c2] dark:[--_info:#91baff] dark:[--_success:#76d5ad] dark:[--_warning:#ffd291] dark:[--_danger:#ffa2ba]">
    <span v-if="$slots.icon" aria-hidden="true" class="shrink-0 text-[var(--_color)] [&_svg]:size-5"><slot name="icon" /></span>
    <div class="min-w-0 grow basis-32 wrap-anywhere"
      :role="announce === 'assertive' ? 'alert' : announce === 'polite' ? 'status' : undefined"
      :aria-atomic="announce !== 'off' ? true : undefined">
      <p v-if="title || $slots.title" class="font-semibold text-[var(--_color)]"><slot name="title">{{title}}</slot></p>
      <div v-if="$slots.default" class="text-[var(--vitril-text-muted,var(--_muted,#66666e))]"><slot /></div>
    </div>
    <div v-if="$slots.actions" class="max-w-full"><slot name="actions" /></div>
  </div>
</template>
<style scoped>
.alert-frame { border-inline-start-width: 3px; border-inline-start-color: var(--_color); }
.alert-frame[data-variant=info] { --_color: var(--vitril-focus,var(--_info,#1b5bcc)); }
.alert-frame[data-variant=success] { --_color: var(--vitril-success,var(--_success,#007044)); }
.alert-frame[data-variant=warning] { --_color: var(--vitril-warning,var(--_warning,#954f00)); }
.alert-frame[data-variant=danger] { --_color: var(--vitril-danger-text,var(--_danger,#b4234a)); }
</style>
