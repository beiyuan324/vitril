<script setup lang="ts">
import { TooltipContent, TooltipPortal, TooltipProvider, TooltipRoot, TooltipTrigger } from './reka-bridge.js'

withDefaults(defineProps<{
  text: string
  side?: 'top' | 'right' | 'bottom' | 'left'
  sideOffset?: number
  delayDuration?: number
  disabled?: boolean
}>(), { side: 'top', sideOffset: 6, delayDuration: 350 })
</script>

<template>
  <!-- The slot is one already-named, focusable trigger. Descriptive text is
       supplemental: Reka suppresses touch hover and binds aria-describedby. -->
  <TooltipProvider :delay-duration="delayDuration" ignore-non-keyboard-focus>
    <TooltipRoot :disabled="disabled || !text">
      <TooltipTrigger as-child><slot /></TooltipTrigger>
      <TooltipPortal>
        <TooltipContent :aria-label="text" :side="side" :side-offset="sideOffset" :collision-padding="8"
          hide-when-detached data-glass-skip class="vitril-tooltip">
          <span aria-hidden="true">{{ text }}</span>
        </TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>

<style>
.vitril-tooltip {
  box-sizing: border-box;
  max-block-size: var(--reka-tooltip-content-available-height, calc(100dvh - 1rem));
  overflow-y: auto;
  overscroll-behavior: contain;
  max-inline-size: min(18rem, var(--reka-tooltip-content-available-width, calc(100vw - 1rem)));
  padding: .375rem .625rem;
  overflow-wrap: anywhere;
  border: 1px solid var(--vitril-tooltip-border, transparent);
  border-radius: var(--vitril-radius-control, .5rem);
  background: var(--vitril-tooltip-bg, #171717);
  color: var(--vitril-tooltip-text, #fff);
  font-size: var(--vitril-text-size-caption, .8125rem);
  line-height: var(--vitril-text-leading-caption, 1.35);
  box-shadow: var(--vitril-shadow-floating, 0 .25rem 1rem rgb(0 0 0 / 18%));
  z-index: var(--vitril-z-tooltip, 52);
}
:where([data-vitril-theme]) .vitril-tooltip {
  font-family: var(--vitril-font-sans, inherit);
  font-weight: var(--vitril-text-weight-normal, inherit);
}
@media (forced-colors: active) {
  .vitril-tooltip { border-color: CanvasText; background: Canvas; color: CanvasText; }
}
</style>
