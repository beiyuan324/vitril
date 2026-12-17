<script setup lang="ts">
defineProps<{
  title?: string
  description?: string
  /** Use only for a result updated in place, e.g. search has become empty. */
  announce?: boolean
}>()
</script>
<template>
  <div class="flex min-w-0 flex-col items-center gap-3 rounded-xl border border-dashed border-[var(--vitril-border,var(--_border,#d1d5db))] bg-[var(--vitril-surface,var(--_surface,#fbfbfc))] p-6 text-center dark:[--_border:#414148] dark:[--_surface:#202024] dark:[--_text:#f3f3f5] dark:[--_muted:#b9b9c2]">
    <span v-if="$slots.icon" aria-hidden="true" class="text-[var(--vitril-text-muted,var(--_muted,#66666e))] [&_svg]:size-8"><slot name="icon" /></span>
    <div :role="announce ? 'status' : undefined" :aria-atomic="announce ? true : undefined" class="min-w-0 wrap-anywhere">
      <p v-if="title || $slots.title" class="text-base font-semibold text-[var(--vitril-text,var(--_text,#0b0b0c))]"><slot name="title">{{title}}</slot></p>
      <div v-if="description || $slots.default" class="text-sm text-[var(--vitril-text-muted,var(--_muted,#66666e))]"><slot>{{description}}</slot></div>
    </div>
    <div v-if="$slots.actions" class="flex flex-wrap justify-center gap-2"><slot name="actions" /></div>
  </div>
</template>
