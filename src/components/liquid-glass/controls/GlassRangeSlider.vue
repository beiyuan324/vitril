<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { GlassCounter } from '../GlassCounter'
import { drawTrack, scaleOptics } from './glass/draw'
import { PRESS, pressedLens, sliderOptics, stepSpring, saturate, type Spring } from './glass/physics'
import { useGlassCanvas } from './glass/useGlassCanvas'
import { Icon, type IconName } from './Icon'
import { useFieldsetDisabled, type Theme } from './shared'

export type RangeSliderProps = {
  value?: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  readOnly?: boolean
  readonly?: boolean
  label?: string
  ariaLabel?: string
  ariaLabelledby?: string
  ariaDescribedby?: string
  ariaValuetext?: string
  /** Submits the value with the form around it under this name. */
  name?: string
  theme?: Theme
  /** Colour of the filled part of the track: a hex, rgb() or named colour, not a CSS variable. Defaults to the kit's blue. */
  color?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  startIcon?: IconName | 'none'
  endIcon?: IconName | 'none'
  showValue?: boolean
  /** At rest: 1 (default) = a flat white pill, 0 = clear glass. Held, it is always clear glass. */
  restFrost?: number
  /** Size of the lens while held: 1 (default) is the full lens, down to 0.57, where it is no taller than the thumb at rest. Its optics shrink with it. */
  lensScale?: number
  refraction?: number
  dispersion?: number
  rimIntensity?: number
  magnification?: number
  motionStretch?: number
  motionSmoothing?: number
  pressSpeed?: number
  pressBounce?: number
}

// The hero slider's design units (params.ts / engine.ts).
const TRACK = 32
const LENS = { w: 245, h: 120 }
const REST = { w: 132, h: 68 }
const THUMB_RAIL_SHARE = .7
const PRESS_LEAD = 22
/** The smallest `lensScale`: a held lens as tall as the thumb at rest. Above 1 it would leave the canvas. */
const MIN_LENS = REST.h / LENS.h
const MARGIN = { x: 80, top: 80, bottom: 220 }
const trackHeights = { sm: 8, md: 12, lg: 18, xl: 26 }


const props = withDefaults(defineProps<Omit<RangeSliderProps,'value'|'onChange'>>(), {
 min:0,max:100,step:1,label:'Volume',size:'md',startIcon:'none',endIcon:'none',showValue:true,restFrost:1,lensScale:1,refraction:37,
 dispersion:.12,rimIntensity:.55,magnification:0,motionStretch:3,motionSmoothing:30,pressSpeed:16,pressBounce:.4,
})
const model = defineModel<number>({default:50})
const clamp = (value:number) => Math.max(props.min,Math.min(props.max,Number.isFinite(value) ? value : props.min))
const current = computed(() => clamp(model.value))
const valueFormat = { maximumFractionDigits: 10 }
const stepSize = computed(() => props.step > 0 && Number.isFinite(props.step) ? props.step : 1)
function setCurrent(value:number) {
  const next = clamp(+value.toFixed(10))
  model.value = next
  return next
}
function syncBounds() {
  if (model.value !== current.value) model.value = current.value
}
watch([model, () => props.min, () => props.max], syncBounds, { flush:'post' })
const labelId = useId()
const areaRef = shallowRef<HTMLDivElement | null>(null)
const grouped = useFieldsetDisabled(areaRef)
const disabled = computed(() => props.disabled || grouped.value)
const readOnly = computed(() => props.readOnly || props.readonly)
const locked = computed(() => disabled.value || readOnly.value)
const areaW = shallowRef(1)
let observer: ResizeObserver | undefined
// A CSS rail and thumb use percentages. Only the active pointer needs
// a pixel width; the optical canvas needs one for its full lifetime.
function trackWidth(el: HTMLDivElement) {
  observer ??= new ResizeObserver(([entry]) => {
    // The first delivery normally repeats the width read at pointerdown.
    if (!optical && Math.round(entry.borderBoxSize?.[0]?.inlineSize ?? 0) === areaW.value) return
    areaW.value = el.offsetWidth || 1
  })
  observer.observe(el)
  areaW.value = el.offsetWidth || 1
}
onMounted(() => {
  syncBounds()
  if (optical && areaRef.value) trackWidth(areaRef.value)
})
onScopeDispose(() => observer?.disconnect())
const unit = computed(() => trackHeights[props.size] / TRACK)
const length = computed(() => Math.max(areaW.value/unit.value,1))
const areaH = computed(() => REST.h*unit.value+8)
const fraction = computed(() => props.max > props.min ? saturate((current.value-props.min)/(props.max-props.min)) : 0)
const sim = shallowRef({value:{x:fraction.value,v:0} as Spring,press:{x:0,v:0} as Spring,stretch:0,pressed:false})
type Contact = { id:number; startX:number; startFraction:number; before:number; moved:boolean; tentative?:Set<number> }
const drag = shallowRef<Contact|null>(null)
const scale = computed(() => Math.min(1,Math.max(MIN_LENS,props.lensScale)) || 1)
const full = computed(() => ({...sliderOptics,refraction:props.refraction,dispersion:props.dispersion,rimIntensity:props.rimIntensity,magnification:props.magnification}))
const optics = computed(() => scale.value===1 ? full.value : scaleOptics(full.value,scale.value))
const held = computed(() => scale.value===1 ? LENS : {w:LENS.w*scale.value,h:LENS.h*scale.value})
  const glassCenter = () => {
    const s = sim.value
    const lens = pressedLens(s.press.x, REST, held.value, props.restFrost, optics.value)
    const pc = saturate(s.press.x)
    const inset = lens.hx * (1 - 0.44 * pc)
    return { lens, x: Math.min(length.value - inset, Math.max(inset, s.value.x * length.value - PRESS_LEAD * scale.value * pc)) }
  }

  const { optical, canvasRef, invalidate } = useGlassCanvas(() => ({
    width: areaW.value + MARGIN.x * 2 * unit.value,
    height: (MARGIN.top + MARGIN.bottom) * unit.value,
    unit: unit.value,
    cursorLight: true,
    step(dt, reduced) {
      const s = sim.value
      const pressTarget = s.pressed ? 1 : 0
      if (reduced) {
        s.value = { x: fraction.value, v: 0 }
        s.press = { x: pressTarget, v: 0 }
        s.stretch = 0
        return false
      }
      const moving = stepSpring(s.value, fraction.value, Math.max(props.motionSmoothing, 0.01), 1, dt)
      // Velocity-driven squash & stretch
      const speed = s.value.v * length.value
      const stretch = Math.max(-0.04, Math.min(0.04, speed * 3e-5 * props.motionStretch))
      s.stretch += (stretch - s.stretch) * Math.min(1, dt * 18)
      const zeta = Math.min(1, Math.max(0.05, 1 - props.pressBounce))
      const pressing = stepSpring(s.press, pressTarget, Math.max(props.pressSpeed, 0.01), zeta, dt)
      return moving || pressing || Math.abs(s.stretch) > 1e-4
    },
    draw(bg, _fg, tokens) {
      const s = sim.value
      drawTrack(bg, {
        x: MARGIN.x * unit.value,
        y: MARGIN.top * unit.value,
        length: areaW.value,
        height: TRACK * unit.value,
        fillEnd: (MARGIN.x + s.value.x * length.value) * unit.value,
        track: tokens.track,
        accent: props.color ?? tokens.accent,
      })
      const { lens, x } = glassCenter()
      return {
        ...lens,
        x: MARGIN.x + x,
        y: MARGIN.top,
        stretchX: 1 + Math.abs(s.stretch),
        stretchY: 1 - Math.abs(s.stretch) * 0.45,
        shiftX: s.stretch * -60,
        // The resting thumb is a white pill in both themes; it turns to glass only while held.value.
        frostCenter: '#ffffff',
        frostEdge: '#e9ebef',
      }
    },
  }))

  // Leave room to show a different position even when a labelled
  // or icon-heavy slider is squeezed into a narrow column.
  const thumbRadius = computed(() => optical
    ? REST.w * unit.value / 2 + 'px'
    : 'min(' + REST.w * unit.value / 2 + 'px, ' + THUMB_RAIL_SHARE * 50 + '%)')
  const thumbWidth = computed(() => optical
    ? REST.w * unit.value + 'px'
    : 'min(' + REST.w * unit.value + 'px, ' + THUMB_RAIL_SHARE * 100 + '%)')

  const setFraction = (f: number) => {
    const raw = saturate(f) * (props.max - props.min)
    const tick = stepSize.value
    return setCurrent(f >= 1 ? props.max : props.min + Math.round(raw / tick) * tick)
  }
  function provision(d: Contact, fraction: number) {
    const now = current.value
    // A later parent or keyboard value becomes the rollback point, not a
    // target an old contact is allowed to restore. Include earlier guesses
    // from this contact: a controlled parent may acknowledge them late.
    if (now !== d.before && !d.tentative?.has(now)) {
      d.before = now
      d.tentative?.clear()
    }
    const values = d.tentative ??= new Set()
    values.add(setFraction(fraction))
  }
  const localX = (e: PointerEvent) => e.clientX - (e.currentTarget as HTMLDivElement).getBoundingClientRect().left

  function onThumb(px: number) {
    if (optical) {
      const {lens,x} = glassCenter()
      return Math.abs(px / unit.value - x) <= lens.hx + 8
    }
    // The CSS thumb follows the model directly. The optical spring doesn't
    // tick in this profile, so its position still reflects the first frame.
    const radius = Math.min(REST.w * unit.value, THUMB_RAIL_SHARE * areaW.value) / 2
    const x = Math.max(radius,Math.min(areaW.value - radius,fraction.value * areaW.value))
    return Math.abs(px - x) <= radius + 8 * unit.value
  }
  const onPointerDown = (e: PointerEvent) => {
    if (disabled.value || e.button !== 0 || drag.value) return
    const el = e.currentTarget as HTMLDivElement
    el.focus({preventScroll:true})
    if (locked.value) return
    if (!optical) trackWidth(el)
    try { el.setPointerCapture(e.pointerId) } catch {}
    sim.value.pressed = true
    invalidate()
    const x = localX(e)
    const jump = !onThumb(x)
    const d: Contact = {id:e.pointerId,startX:e.clientX,startFraction:jump ? x / areaW.value : fraction.value,before:current.value,moved:false}
    drag.value = d
    if (jump) provision(d, d.startFraction)
    e.preventDefault()
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.value
    if (!d || e.pointerId !== d.id || locked.value) return
    const dx = e.clientX - d.startX
    if (Math.abs(dx) > 3) d.moved = true
    const next = d.startFraction + dx / areaW.value
    if (d.moved) {
      d.tentative = undefined
      setFraction(next)
    } else provision(d, next)
  }
  function stopDrag() {
    const d = drag.value
    if (!d) return
    drag.value = null
    if (!optical) observer?.disconnect()
    sim.value.pressed = false
    if (areaRef.value?.hasPointerCapture(d.id)) areaRef.value.releasePointerCapture(d.id)
    invalidate()
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.value
    if (!d || e.pointerId !== d.id) return
    // A cancelled track tap undoes its tentative change, not an unrelated
    // update. If a controlled parent is still waiting, send the rollback
    // value so it can supersede the pending proposal.
    if (e.type === 'pointercancel' && d.tentative && !locked.value &&
      (current.value === d.before || d.tentative.has(current.value))) setCurrent(d.before)
    stopDrag()
  }

watch([locked,disabled], () => {
  if (locked.value) stopDrag()
  if (disabled.value) areaRef.value?.blur()
})
watch([fraction, areaW, unit, optics, () => props.theme, () => props.color], () => invalidate(), {flush:'post'})
function onKey(e:KeyboardEvent) {
  if (locked.value || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return
  const step = stepSize.value
  const page = Math.max(1,Math.round((props.max - props.min) / (10 * step)))
  let delta = 0
  switch (e.key) {
    case 'ArrowRight': case 'ArrowUp': delta = 1; break
    case 'ArrowLeft': case 'ArrowDown': delta = -1; break
    case 'PageUp': delta = page; break
    case 'PageDown': delta = -page; break
    case 'Home': case 'End': break
    default: return
  }
  e.preventDefault()
  // A deliberate key takes over an uncommitted tap, even when both happen
  // to choose the same number. Its value cannot belong to the old touch.
  if (drag.value?.tentative) stopDrag()
  if (!delta) return setCurrent(e.key === 'Home' ? props.min : props.max)
  // The maximum can be between whole steps. Moving back from it should
  // visit the nearest tick, not skip over it; avoid decimal drift at ticks.
  const tick = +((current.value - props.min) / step).toFixed(10)
  const from = delta > 0 ? Math.floor(tick) : Math.ceil(tick)
  setCurrent(props.min + (from + delta) * step)
}
</script>
<template>
  <div :data-theme="theme" class="flex w-full max-w-md flex-col gap-2">
    <div v-if="label || showValue" class="flex items-center justify-between gap-2 px-1 text-[13px] font-medium">
      <span :id="labelId" class="min-w-0 text-neutral-900 [overflow-wrap:anywhere] dark:text-white">{{label}}</span>
      <GlassCounter v-if="showValue" :value="current" :format="valueFormat" follow class="max-w-1/2 shrink-0 whitespace-normal! wrap-anywhere text-neutral-600 dark:text-neutral-400" />
    </div>
    <div class="flex items-center text-neutral-500" style="column-gap:clamp(4px,6%,1rem)">
      <Icon v-if="startIcon !== 'none'" :name="startIcon" :size="Math.max(14,trackHeights[size]+4)" class="relative z-10" />
      <div ref="areaRef" role="slider" :tabindex="disabled ? -1 : 0" :aria-disabled="disabled || undefined" :aria-readonly="readOnly || undefined"
        :aria-labelledby="ariaLabelledby || (!ariaLabel && label ? labelId : undefined)"
        :aria-label="ariaLabel || (ariaLabelledby || !label ? label || 'Range' : undefined)" :aria-describedby="ariaDescribedby"
        :aria-valuenow="current" :aria-valuemin="min" :aria-valuemax="max" :aria-valuetext="ariaValuetext"
        class="relative flex-1 cursor-grab touch-pan-y rounded-full select-none active:cursor-grabbing aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-readonly:cursor-default focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3291FF]"
        :style="{height:areaH+'px'}" @keydown="onKey" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp" @lostpointercapture="onPointerUp">
        <span aria-hidden="true" class="absolute left-0 right-0 top-1/2 -translate-y-1/2 rounded-full border border-neutral-500 bg-muted [:where(&)]:bg-neutral-500 forced-colors:border-[CanvasText]" :style="{height:trackHeights[size]+'px'}">
          <span class="block h-full rounded-full forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight]!" :style="{width: fraction*100+'%',background:color || '#3291FF'}" />
        </span>
        <span aria-hidden="true" class="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-neutral-500 bg-white shadow-sm forced-colors:border-2 forced-colors:border-[ButtonText]" :style="{left:'clamp('+thumbRadius+', '+fraction*100+'%, calc(100% - '+thumbRadius+'))',width:thumbWidth,height:REST.h*unit+'px'}" />
        <canvas v-if="optical" ref="canvasRef" aria-hidden="true" class="pointer-events-none absolute"
          :style="{left:-MARGIN.x*unit+'px',top:areaH/2-MARGIN.top*unit+'px',width:areaW+2*MARGIN.x*unit+'px',height:(MARGIN.top+MARGIN.bottom)*unit+'px'}" />
      </div>
      <Icon v-if="endIcon !== 'none'" :name="endIcon" :size="Math.max(14,trackHeights[size]+4)" class="relative z-10" />
    </div>
    <input v-if="name" type="hidden" :name="name" :value="current" :disabled="disabled" />
  </div>
</template>
