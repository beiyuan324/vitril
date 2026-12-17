<script setup lang="ts">
withDefaults(defineProps<{
  variant?: 'line' | 'rect' | 'circle'
  width?: string
  height?: string
  /** Opt in to a CSS-only pulse. Defaults to static, even in large grids. */
  animated?: boolean
}>(),{variant:'line'})
</script>
<template>
  <span aria-hidden="true" :data-animated="animated ? '' : undefined"
    :class="variant === 'circle' ? 'aspect-square w-10 rounded-full' : variant === 'rect' ? 'h-24 w-full rounded-xl' : 'h-4 w-full rounded-full'"
    class="skeleton block max-w-full bg-[var(--vitril-border,var(--_skeleton,#d1d5db))] dark:[--_skeleton:#414148]"
    :style="{ inlineSize:width, blockSize:height }" />
</template>
<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .skeleton[data-animated] { animation: vitril-skeleton-pulse 1.8s ease-in-out infinite; }
}
@keyframes vitril-skeleton-pulse {
  50% { opacity: .55; }
}
@media (forced-colors: active) {
  .skeleton { border: 1px dashed GrayText; }
}
</style>
