<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { drawTrack, scaleOptics } from './glass/draw'
import { PRESS, pressedLens, saturate, sliderOptics, stepSpring, type Spring } from './glass/physics'
import { useGlassCanvas } from './glass/useGlassCanvas'
import { useToggleText, type Theme, type ToggleText } from './shared'

export type SwitchProps = ToggleText & {
  checked?: boolean
  onChange?: (checked: boolean) => void
  theme?: Theme
  /** Colour of the track while on: a hex, rgb() or named colour, not a CSS variable. Defaults to the kit's blue. */
  color?: string
  size?: 'sm' | 'md' | 'lg'
  labelSide?: 'left' | 'right'
  disabled?: boolean
  readOnly?: boolean
  readonly?: boolean
  /** Submits with the form around it under this name while on. */
  name?: string
  /** Pressed lens size relative to the resting knob. */
  lensScale?: number
  refraction?: number
  knobBounce?: number
}

// Design units: a 60-unit-tall track with a 51-unit frosted knob (iOS proportions).
const TRACK = { w: 137, h: 60 }
const KNOB = { w: 81, h: 51 }
const PAD = (TRACK.h - KNOB.h) / 2
const MARGIN = { x: 60, top: 50, bottom: 130 }
const heights = { sm: 22, md: 28, lg: 36 }
/** A flick: let go while the knob still moves at least `speed` px per ms (over the last `window` ms), and it goes the way it was flicked. */
const FLICK = { speed: 0.11, window: 80 }


const props = withDefaults(defineProps<Omit<SwitchProps,'checked'|'onChange'>>(), {
 label:'Notifications', size:'md', labelSide:'right', lensScale:1.55, refraction:26, knobBounce:.3,
})
const model = defineModel<boolean>({ default: false })
const id = useId()
const text = useToggleText(props, id)
// Changing the wrapper tag when an async label arrives would replace the
// button, dropping keyboard focus and interrupting captured gestures.
const wrapperTag = props.label ? 'div' : 'span'
const button = shallowRef<HTMLButtonElement>()
// The first direct legend is exempt from a disabled fieldset, and that
// legend can change while this button stays mounted. Native activation is
// blocked immediately, but touch events for a custom drag can still arrive.
const grouped = shallowRef(false)
let fieldsetObserver: MutationObserver | undefined
onMounted(() => {
  const element = button.value
  if (!element) return
  const groups: HTMLFieldSetElement[] = []
  for (let group = element.closest('fieldset'); group; group = group.parentElement?.closest('fieldset') ?? null)
    groups.push(group)
  if (!groups.length) return
  const update = () => {
    grouped.value = groups.some(group => group.disabled && !group.querySelector(':scope > legend')?.contains(element))
  }
  const includesLegend = (nodes: NodeList) => Array.from(nodes).some(node => node instanceof HTMLLegendElement)
  update()
  fieldsetObserver = new MutationObserver(records => {
    if (records.some(record => record.type === 'attributes' || includesLegend(record.addedNodes) || includesLegend(record.removedNodes))) update()
  })
  for (const group of groups) fieldsetObserver.observe(group, { attributes: true, attributeFilter: ['disabled'], childList: true })
})
onScopeDispose(() => fieldsetObserver?.disconnect())
const disabled = computed(() => props.disabled || grouped.value)
const readOnly = computed(() => props.readOnly || props.readonly)
const locked = computed(() => disabled.value || readOnly.value)
const setOn = (value: boolean) => { model.value = value }
  const unit = computed(() => heights[props.size] / TRACK.h)
  const w = computed(() => TRACK.w * unit.value)
  const h = computed(() => TRACK.h * unit.value)
  const travel = TRACK.w - KNOB.w - PAD * 2

  const sim = shallowRef({
    pos: { x: model.value ? 1 : 0, v: 0 } as Spring,
    press: { x: 0, v: 0 } as Spring,
    pressed: false,
    dragPos: null as number | null,
  })
  // One pointer at a time (a second finger changes nothing), and where it has been lately: a flick toggles whatever the knob's place.
  const drag = shallowRef<{ id: number; startX: number; startPos: number; moved: boolean; trail: { x: number; t: number }[] } | null>(null)
  const pointerToggled = shallowRef(false)

  const { optical, canvasRef, invalidate } = useGlassCanvas(() => ({
    width: (TRACK.w + MARGIN.x * 2) * unit.value,
    height: (TRACK.h + MARGIN.top + MARGIN.bottom) * unit.value,
    unit: unit.value,
    cursorLight: true,
    step(dt, reduced) {
      const s = sim.value
      const target = s.dragPos ?? (model.value ? 1 : 0)
      if (reduced) {
        s.pos = { x: target, v: 0 }
        s.press = { x: s.pressed ? 1 : 0, v: 0 }
        return false
      }
      // The knob swells into the clear lens while it crosses the track, then settles.
      const travelling = s.dragPos === null && Math.abs(s.pos.x - target) > 0.08
      const a = s.dragPos !== null ? stepSpring(s.pos, target, 40, 1, dt) : stepSpring(s.pos, target, 15, 1 - props.knobBounce, dt)
      const b = stepSpring(s.press, s.pressed || travelling ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
      return a || b
    },
    draw(bg, _fg, tokens) {
      const s = sim.value
      drawTrack(bg, {
        x: MARGIN.x * unit.value,
        y: (MARGIN.top + TRACK.h / 2) * unit.value,
        length: w.value,
        height: h.value,
        fillEnd: (MARGIN.x + TRACK.w) * unit.value,
        track: tokens.track,
        accent: props.color ?? tokens.accent,
        fillOpacity: saturate(s.pos.x),
      })
      const k = (KNOB.h * props.lensScale) / 120
      const o = { ...scaleOptics(sliderOptics, k), refraction: props.refraction, cornerRadius: 999 }
      const lens = pressedLens(s.press.x, KNOB, { w: KNOB.w * props.lensScale, h: KNOB.h * props.lensScale }, 1, o)
      return {
        ...lens,
        x: MARGIN.x + PAD + KNOB.w / 2 + s.pos.x * travel,
        y: MARGIN.top + TRACK.h / 2,
        stretchX: 1,
        stretchY: 1,
        shiftX: 0,
        // The resting knob stays a white pill in both themes.
        frostCenter: '#ffffff',
        frostEdge: '#e9ebef',
      }
    },
  }))

  // Drag deltas and flick velocity use viewport coordinates, not a fresh
  // layout measurement for every point in the pointer trail.
  const onPointerDown = (e: PointerEvent) => {
    if (locked.value || e.button !== 0 || drag.value) return
    pointerToggled.value = false
    try { (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId) } catch {}
    sim.value.pressed = true
    invalidate()
    drag.value = { id: e.pointerId, startX: e.clientX, startPos: model.value ? 1 : 0, moved: false, trail: [{ x: e.clientX, t: e.timeStamp }] }
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.value
    if (!d || e.pointerId !== d.id || locked.value) return
    d.trail.push({ x: e.clientX, t: e.timeStamp })
    while (d.trail.length > 2 && e.timeStamp - d.trail[0].t > FLICK.window) d.trail.shift()
    const dx = e.clientX - d.startX
    if (!d.moved && Math.abs(dx) < 3) return
    d.moved = true
    sim.value.dragPos = saturate(d.startPos + dx / (travel * unit.value))
    invalidate()
  }
  function stopDrag(guardClick = true) {
    const d = drag.value
    if (!d) return
    drag.value = null
    sim.value.pressed = false
    sim.value.dragPos = null
    // A browser click may still follow pointerup, even if the control was
    // disabled and then re-enabled while the same finger was down.
    pointerToggled.value = guardClick
    if (button.value?.hasPointerCapture(d.id)) button.value.releasePointerCapture(d.id)
    invalidate()
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.value
    if (!d || e.pointerId !== d.id) return
    if (e.type === 'pointerup' && !locked.value) {
      const first = d.trail[0]
      const span = e.timeStamp - first.t
      const speed = span > 0 && span <= FLICK.window * 2 ? (e.clientX - first.x) / span : 0
      const next = !d.moved ? !model.value : Math.abs(speed) >= FLICK.speed ? speed > 0 : (sim.value.dragPos ?? 0) > 0.5
      setOn(next)
    }
    // An actual pointercancel has no click. Keep the guard for pointerup
    // or capture loss that can be followed by the old contact's click.
    stopDrag(e.type !== 'pointercancel')
  }

// Space activates a native button on keyup. A lock between keydown and
// keyup cancels this press even if the button is already enabled again.
let cancelledSpace = false
function space(event: KeyboardEvent) {
  if (event.type === 'keydown' && !event.repeat) cancelledSpace = locked.value
  if (cancelledSpace) event.preventDefault()
}
watch(locked, blocked => {
  if (blocked) {
    cancelledSpace = true
    stopDrag()
  }
})
watch([model, () => props.theme, () => props.color, unit], () => invalidate(), { flush: 'post' })
// The label sends a trusted pointer click without a new down on its
// button. A stale suppression from a cancelled drag belongs to the old
// contact, not this new press.
function labelDown(event: PointerEvent) {
  if (event.button === 0 && !drag.value) pointerToggled.value = false
}
function toggle(event: MouseEvent) {
  if (pointerToggled.value && event.detail !== 0) { pointerToggled.value = false; return }
  pointerToggled.value = false
  if (!locked.value) setOn(!model.value)
}
</script>
<template>
  <component :is="wrapperTag" :data-theme="theme" :class="['inline-flex min-w-0 max-w-full items-center gap-3',labelSide==='left' && 'flex-row-reverse']">
    <button ref="button" :id="id" type="button" role="switch" :aria-readonly="readOnly || undefined" :aria-checked="model" :aria-label="text.label" :aria-labelledby="text.labelledBy" :aria-describedby="text.describedBy" :disabled="disabled"
      class="relative shrink-0 cursor-pointer touch-none rounded-full disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
      :style="{ width: w+'px', height:h+'px' }" @click="toggle" @keydown.space="space" @keyup.space="space" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp" @lostpointercapture="onPointerUp">
      <span aria-hidden="true" class="glass-switch-track absolute inset-0 rounded-full transition-colors" :style="{background:model ? (color || '#3291FF') : '#787880'}" />
      <span aria-hidden="true" class="glass-switch-thumb absolute rounded-full bg-white shadow-sm transition-[left]" :style="{width:KNOB.w*unit+'px',height:KNOB.h*unit+'px',top:PAD*unit+'px',left:(PAD+(model ? travel : 0))*unit+'px'}" />
      <canvas v-if="optical" ref="canvasRef" aria-hidden="true" class="pointer-events-none absolute"
       :style="{left: -MARGIN.x*unit+'px',top: -MARGIN.top*unit+'px',width:(TRACK.w+2*MARGIN.x)*unit+'px',height:(TRACK.h+MARGIN.top+MARGIN.bottom)*unit+'px'}" />
    </button>
    <input v-if="name && model" type="hidden" :name="name" value="on" :disabled="disabled" />
    <label v-if="label" :for="id" class="relative flex min-w-0 cursor-pointer flex-col wrap-anywhere select-none" @pointerdown="labelDown">
      <span class="text-[13px] font-medium text-neutral-900 dark:text-white">{{label}}</span>
      <span v-if="description" :id="id+'-description'" class="text-[12px] text-neutral-500">{{description}}</span>
    </label>
  </component>
</template>
<style>
/* Preserve the user's palette on the two painted parts, not the label. */
@media (forced-colors: active) {
  .glass-switch-track, .glass-switch-thumb { forced-color-adjust: none; }
  .glass-switch-track { background: ButtonFace !important; border: 1px solid ButtonText; transition: none; }
  .glass-switch-thumb { background: ButtonText; box-shadow: none; }
  [aria-checked="true"] > .glass-switch-track { background: Highlight !important; }
  [aria-checked="true"] > .glass-switch-thumb { background: HighlightText; }
}
</style>
