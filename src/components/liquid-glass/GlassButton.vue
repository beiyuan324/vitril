<script setup lang="ts">
import { Comment, Fragment, cloneVNode, computed, h, isVNode, shallowRef, useAttrs, useSlots, type VNode } from 'vue'
import { GlassLayer, type GlassMaterial } from './glass-layer'
import { GlassSwap } from './GlassSwap'
import type { GlassTempo } from './engine'
defineOptions({ inheritAttrs: false })
const props = withDefaults(defineProps<{
  material?: GlassMaterial; size?: 'sm'|'md'|'lg'|'xl'; iconPosition?: 'start'|'end';
  variant?: 'default'|'primary'|'danger'|'ghost'; density?: 'default'|'compact'; iconOnly?: boolean;
  tint?: number; pull?: boolean; asChild?: boolean; tempo?: GlassTempo; type?: 'button'|'submit'|'reset';
  disabled?: boolean; renderGlass?: boolean; action?: (event: MouseEvent) => void | Promise<unknown>;
}>(), { material: 'clear', variant: 'default', iconPosition: 'end', pull: true, type: 'button', renderGlass: true })
const slots = useSlots(), attrs = useAttrs()
const pending = shallowRef(false)
const scopeSize = computed(() => props.size === undefined && props.density === undefined
  ? props.iconOnly ? 'icon-button' : 'button'
  : undefined)
// A semantic action must keep its contrast in either profile. An optical
// layer replaces its host background, so these variants use CSS only.
const glass = computed(() => props.variant === 'default' && props.renderGlass)
const variants = {
  primary: 'bg-[var(--vitril-primary,#1b5bcc)] text-white hover:bg-[var(--vitril-primary-hover,#164ba8)]',
  danger: 'bg-[var(--vitril-danger,#b4234a)] text-white hover:bg-[var(--vitril-danger-hover,#941d3d)]',
  ghost: 'bg-transparent text-inherit hover:bg-current/10',
}
const sizes = {
  sm: ['h-8 gap-1.5 text-[13px] [&_svg]:size-3.5', 'px-4', 'w-8 p-0'],
  md: ['h-10 gap-2 text-sm [&_svg]:size-4', 'px-5', 'w-10 p-0'],
  lg: ['h-12 gap-2 text-[15px] [&_svg]:size-[18px]', 'px-6', 'w-12 p-0'],
  xl: ['h-16 gap-2.5 text-lg [&_svg]:size-5', 'px-8', 'w-16 p-0'],
}
const fallback = 'border border-black/10 bg-white/60 text-neutral-900 shadow-sm dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'
const base = 'inline-flex shrink-0 cursor-pointer items-center justify-center font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 [&_svg]:shrink-0'
function classes(extra?: unknown) {
  const own = [attrs.class, extra].flat().join(' ')
  const [size, padding, square] = sizes[props.size ?? (props.density === 'compact' ? 'sm' : 'md')]
  const tone = props.variant === 'default'
    ? props.material === 'clear' && [fallback, glass.value && 'backdrop-blur-md']
    : variants[props.variant]
  return [base, /(^|\s)!?rounded-/.test(own) ? '' : 'rounded-full', size, props.iconOnly ? square : padding, tone]
}
async function invoke(e: MouseEvent) {
  if (pending.value || props.disabled) {
    // Preventing the default alone still invokes the user's click handlers
    // on the slotted child and on this button while an action is pending.
    e.preventDefault()
    e.stopImmediatePropagation()
    return
  }
  if (!props.action) return
  const result = props.action(e)
  if (result && typeof result.then === 'function') {
    pending.value = true
    try { await result } finally { pending.value = false }
  }
}
const blocked = computed(() => props.disabled || pending.value)
function decorated(label: () => any) {
  const layer = glass.value ? h(GlassLayer, { material: props.material, tint: props.tint, pull: props.pull }) : null
  if (props.iconOnly && slots.icon) {
    return [
      layer,
      h('span', { 'aria-hidden': 'true', class: 'inline-flex' }, slots.icon()),
      h('span', { class: 'sr-only' }, label()),
    ]
  }
  return [
    layer,
    slots.icon && props.iconPosition === 'start' ? h(GlassSwap, null, { default: slots.icon }) : null,
    h(GlassSwap, null, { default: label }),
    slots.icon && props.iconPosition === 'end' ? h(GlassSwap, null, { default: slots.icon }) : null,
  ]
}
function child(): VNode | null {
  const root = slots.default?.().filter((n) => n.type !== Comment)
  if (root?.length !== 1 || !isVNode(root[0])) return null
  const vnode = root[0]
  const children = vnode.children
  const label = () => children && typeof children === 'object' && !Array.isArray(children) && 'default' in children
    ? (children.default as (() => unknown))() : children
  const next = cloneVNode(vnode, { ...attrs, class: [attrs.class, classes(vnode.props?.class)],
    'data-glass-host': '', 'data-glass-tempo': props.tempo, 'data-vitril-implicit-size': scopeSize.value,
    'aria-busy': pending.value || undefined, 'aria-disabled': blocked.value || undefined, onClickCapture: invoke })
  const items = decorated(label)
  next.children = typeof next.type === 'string' ? items as VNode[] : { default: () => items }
  next.shapeFlag = (next.shapeFlag & ~(8 | 16 | 32)) | (typeof next.type === 'string' ? 16 : 32)
  return next
}
const AsChild = () => child()
</script>
<template>
  <AsChild v-if="asChild" />
  <button v-else v-bind="$attrs" :class="classes()" data-glass-host :data-glass-tempo="tempo" :data-vitril-implicit-size="scopeSize"
    :type="type" :disabled="disabled" :aria-disabled="pending || undefined" :aria-busy="pending || undefined"
    @click.capture="invoke">
    <GlassLayer v-if="glass" :material="material" :tint="tint" :pull="pull" />
    <template v-if="iconOnly && $slots.icon">
      <span aria-hidden="true" class="inline-flex"><slot name="icon" /></span>
      <span class="sr-only"><slot /></span>
    </template>
    <template v-else>
      <GlassSwap v-if="$slots.icon && iconPosition === 'start'"><slot name="icon" /></GlassSwap>
      <GlassSwap><slot /></GlassSwap>
      <GlassSwap v-if="$slots.icon && iconPosition === 'end'"><slot name="icon" /></GlassSwap>
    </template>
  </button>
</template>

<style>
@layer glass-workbench {
  :where([data-vitril-density=compact]) {
    --_vitril-scope-button-height: var(--vitril-control-min-height, 2rem);
    --_vitril-scope-button-padding: 1rem;
    --_vitril-scope-button-gap: var(--vitril-control-gap, .375rem);
  }
  :where([data-vitril-density=default]) {
    --_vitril-scope-button-height: initial;
    --_vitril-scope-button-padding: initial;
    --_vitril-scope-button-gap: initial;
  }
  :where([data-vitril-implicit-size="button"], [data-vitril-implicit-size="icon-button"]) {
    height: var(--_vitril-scope-button-height, revert-layer);
    gap: var(--_vitril-scope-button-gap, revert-layer);
  }
  :where([data-vitril-implicit-size="button"]) {
    padding-inline: var(--_vitril-scope-button-padding, revert-layer);
  }
  :where([data-vitril-implicit-size="icon-button"]) {
    width: var(--_vitril-scope-button-height, revert-layer);
  }
}
</style>
