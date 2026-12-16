<script setup lang="ts">
import { computed, useAttrs, type Component } from 'vue'
import { GlassLayer, type GlassMaterial, type GlassOptics } from './glass-layer'
defineOptions({ inheritAttrs: false })
const attrs = useAttrs()
const props = withDefaults(defineProps<{ as?: string | Component; interactive?: boolean; material?: GlassMaterial; tint?: number; blur?: number; live?: boolean; backdrop?:string; except?:string; renderGlass?:boolean; optics?: GlassOptics; shadow?:boolean }>(), { material: 'clear', blur: 3, renderGlass: true, shadow: true })
const dark = { tintColor: '#282828', tint: 0.62, borderColor: '#ffffff', borderAlpha: 0.45, outlineColor: '#000000', outlineAlpha: 0.17 }
const optics = computed<GlassOptics>(() => ({
  bendMode: 'radial', borderColor: '#000000', borderAlpha: 0, borderWidth: .95,
  outlineColor: '#000000', outlineAlpha: 0, outlineWidth: .1, frostMix: 1, frostEdge: 1, saturation: 1.5,
  refraction: 1, bendDepth: .7, bendCurve: 12, dispersion: 0, magnify: 0, light: 0, cursorLight: false, shadow: 0,
  ...props.optics, dark: { ...dark, tint: props.tint ?? dark.tint,
    borderColor: props.optics?.borderColor ?? dark.borderColor, borderAlpha: props.optics?.borderAlpha ?? dark.borderAlpha,
    outlineColor: props.optics?.outlineColor ?? dark.outlineColor, outlineAlpha: props.optics?.outlineAlpha ?? dark.outlineAlpha,
    ...props.optics?.dark }
}))
const look = computed(() => ({
  '--glass-card-tint': `${Math.min(1, Math.max(0, props.tint ?? .85)) * 100}%`,
  '--glass-card-tint-dark': `${Math.min(1, Math.max(0, props.tint ?? .62)) * 100}%`,
  '--glass-card-blur': `${Math.max(0, props.blur)}px`
}))
const fallback = 'border border-transparent bg-white/(--glass-card-tint) text-neutral-900 dark:border-white/45 dark:bg-[#282828]/(--glass-card-tint-dark) dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'
</script>
<template>
  <component :is="as ?? 'div'" v-bind="$attrs" data-glass-host :class="[!/(^|\s)!?rounded-/.test(String(attrs.class ?? '')) && 'rounded-[28px]', material === 'clear' && fallback, material === 'clear' && renderGlass && 'backdrop-blur-(--glass-card-blur) backdrop-saturate-150']" :style="look">
    <GlassLayer v-if="renderGlass" :material="material" :tint="tint ?? .85" :blur="blur" :live="live" :backdrop="backdrop" :except="except" :swell="!!interactive" :pull="false" :optics="optics" />
    <span v-if="shadow" aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-[inherit]" style="z-index:-2;box-shadow:0 16.5px 36px rgba(0,0,0,.08),0 26.4px 55.9px rgba(0,0,0,.08)" />
    <slot />
  </component>
</template>
