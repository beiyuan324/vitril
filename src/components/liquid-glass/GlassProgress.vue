<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  /** Accessible name of the operation. Use aria-labelledby for an external label. */
  label?: string
  /** A missing, null or non-finite value is indeterminate. */
  value?: number | null
  max?: number
  /** Optional transition or indeterminate sweep. Static under reduced motion. */
  animated?: boolean
}>(), { max:100 })
const maximum = computed(() => Number.isFinite(props.max) && props.max > 0 ? props.max : 100)
const current = computed(() => typeof props.value === 'number' && Number.isFinite(props.value)
  ? Math.max(0,Math.min(props.value,maximum.value))
  : undefined)
const fraction = computed(() => current.value === undefined ? 1 : current.value / maximum.value)
</script>
<template>
  <div role="progressbar" :aria-label="label" :aria-valuenow="current"
    :aria-valuemin="0" :aria-valuemax="maximum" :data-indeterminate="current === undefined ? '' : undefined"
    :data-animated="animated ? '' : undefined"
    class="progress-track relative h-2 min-w-0 overflow-hidden rounded-full bg-[var(--vitril-border,var(--_track,#d1d5db))] dark:[--_track:#414148] dark:[--_accent:#91baff]">
    <span aria-hidden="true"
      class="progress-fill absolute inset-0 rounded-full bg-[var(--_accent,var(--vitril-primary,#1b5bcc))]"
      :style="{ '--_fraction':fraction }" />
  </div>
</template>
<style scoped>
.progress-fill { transform: scaleX(var(--_fraction)); transform-origin: left; }
.progress-fill:dir(rtl) { transform-origin: right; }
.progress-track[data-indeterminate] .progress-fill {
  mask-image: repeating-linear-gradient(115deg, #000 0 5px, transparent 5px 10px);
}
@media (prefers-reduced-motion: no-preference) {
  .progress-track[data-animated]:not([data-indeterminate]) .progress-fill {
    transition: transform var(--vitril-motion-normal,200ms) ease-out;
  }
  .progress-track[data-animated][data-indeterminate] .progress-fill {
    mask-image: none;
    animation: vitril-progress-sweep 1.6s ease-in-out infinite;
  }
  .progress-track[data-animated][data-indeterminate] .progress-fill:dir(rtl) {
    animation-direction: reverse;
  }
}
@keyframes vitril-progress-sweep {
  from { transform: translateX(-32%) scaleX(.32); transform-origin: left; }
  to { transform: translateX(100%) scaleX(.32); transform-origin: left; }
}
@media (forced-colors: active) {
  .progress-track { border: 1px solid CanvasText; }
  .progress-fill { forced-color-adjust: none; background: Highlight; }
}
</style>
