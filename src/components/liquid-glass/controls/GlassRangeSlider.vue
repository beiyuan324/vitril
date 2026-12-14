<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { GlassCounter } from '../GlassCounter'
import { drawTrack, scaleOptics } from './glass/draw'
import { PRESS, pressedLens, sliderOptics, stepSpring, saturate, type Spring } from './glass/physics'
import { useGlassCanvas } from './glass/useGlassCanvas'
import { Icon, type IconName } from './Icon'
import type { Theme } from './shared'

export type RangeSliderProps = {
  value?: number
  onChange?: (value: number) => void
  min?: number
  max?: number
  step?: number
  label?: string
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
const setCurrent = (value:number) => {model.value = +value.toFixed(10)}
const labelId = useId()
const areaRef = shallowRef<HTMLDivElement | null>(null)
const areaW = shallowRef(1)
let observer: ResizeObserver | undefined
onMounted(() => {
  if (!areaRef.value) return
  observer = new ResizeObserver(() => { areaW.value = areaRef.value?.offsetWidth || 1 })
  observer.observe(areaRef.value)
  areaW.value = areaRef.value.offsetWidth || 1
})
onScopeDispose(() => observer?.disconnect())
const unit = computed(() => trackHeights[props.size] / TRACK)
const length = computed(() => Math.max(areaW.value/unit.value,1))
const areaH = computed(() => REST.h*unit.value+8)
const fraction = computed(() => props.max > props.min ? saturate((model.value-props.min)/(props.max-props.min)) : 0)
const sim = shallowRef({value:{x:fraction.value,v:0} as Spring,press:{x:0,v:0} as Spring,stretch:0,pressed:false})
const drag = shallowRef<{id:number;startX:number;startFraction:number;before:number;moved:boolean}|null>(null)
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

  const setFraction = (f: number) => {
    const raw = props.min + saturate(f) * (props.max - props.min)
    setCurrent(Math.min(props.max, Math.max(props.min, props.min + Math.round((raw - props.min) / props.step) * props.step)))
  }
  const localX = (e: PointerEvent) => e.clientX - (e.currentTarget as HTMLDivElement).getBoundingClientRect().left

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 || drag.value) return
    try { (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId) } catch {}
    (e.currentTarget as HTMLDivElement).focus({preventScroll:true})
    sim.value.pressed = true
    invalidate()
    const x = localX(e)
    const { lens, x: gx } = glassCenter()
    let start = fraction.value
    // Clicked the track rather than the glass: jump there, then drag relative to it.
    if (Math.abs(x / unit.value - gx) > lens.hx + 8) {
      start = x / areaW.value
      setFraction(start)
    }
    drag.value = { id: e.pointerId, startX: x, startFraction: start, before: model.value, moved: false }
    e.preventDefault()
  }
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.value
    if (!d || e.pointerId !== d.id) return
    const dx = localX(e) - d.startX
    if (Math.abs(dx) > 3) d.moved = true
    setFraction(d.startFraction + dx / areaW.value)
  }
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.value
    if (d && e.pointerId !== d.id) return
    // A touch the page took for a scroll leaves the value as it found it.
    if (d && e.type === 'pointercancel' && !d.moved) setCurrent(d.before)
    drag.value = null
    sim.value.pressed = false
    invalidate()
  }


watch([model, areaW, unit, optics, () => props.theme, () => props.color], () => invalidate(), {flush:'post'})
function onKey(e:KeyboardEvent) {
  let value = model.value
  const step = props.step || 1
  switch (e.key) {
    case 'ArrowRight': case 'ArrowUp': value+=step; break
    case 'ArrowLeft': case 'ArrowDown': value-=step; break
    case 'PageUp': value+=(props.max-props.min)/10; break
    case 'PageDown': value-=(props.max-props.min)/10; break
    case 'Home': value=props.min; break
    case 'End': value=props.max; break
    default:return
  }
  e.preventDefault()
  setFraction((value-props.min)/Math.max(Number.EPSILON,props.max-props.min))
}
</script>
<template>
  <div :data-theme="theme" class="flex w-full max-w-md flex-col gap-2">
    <div v-if="label || showValue" class="flex items-center justify-between px-1 text-[13px] font-medium">
      <span :id="labelId" class="text-neutral-900 dark:text-white">{{label}}</span>
      <GlassCounter v-if="showValue" :value="Math.round(model)" follow class="text-neutral-500" />
    </div>
    <div class="flex items-center gap-4 text-neutral-500">
      <Icon v-if="startIcon !== 'none'" :name="startIcon" :size="Math.max(14,trackHeights[size]+4)" class="relative z-10" />
      <div ref="areaRef" role="slider" tabindex="0" :aria-labelledby="label ? labelId : undefined" :aria-label="label ? undefined : 'Range'"
        :aria-valuenow="model" :aria-valuemin="min" :aria-valuemax="max"
        class="relative flex-1 cursor-grab touch-pan-y rounded-full select-none active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3291FF]"
        :style="{height:areaH+'px'}" @keydown="onKey" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp" @pointercancel="onPointerUp">
        <span aria-hidden="true" class="absolute left-0 right-0 top-1/2 -translate-y-1/2 rounded-full bg-muted" :style="{height:trackHeights[size]+'px'}">
          <span class="block h-full rounded-full" :style="{width: fraction*100+'%',background:color || '#3291FF'}" />
        </span>
        <span aria-hidden="true" class="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-sm" :style="{left:'clamp('+REST.w*unit/2+'px, '+fraction*100+'%, calc(100% - '+REST.w*unit/2+'px))',width:REST.w*unit+'px',height:REST.h*unit+'px'}" />
        <canvas v-if="optical" ref="canvasRef" aria-hidden="true" class="pointer-events-none absolute"
          :style="{left:-MARGIN.x*unit+'px',top:areaH/2-MARGIN.top*unit+'px',width:areaW+2*MARGIN.x*unit+'px',height:(MARGIN.top+MARGIN.bottom)*unit+'px'}" />
      </div>
      <Icon v-if="endIcon !== 'none'" :name="endIcon" :size="Math.max(14,trackHeights[size]+4)" class="relative z-10" />
    </div>
    <input v-if="name" type="hidden" :name="name" :value="model" />
  </div>
</template>
