<script lang="ts">
type CheckboxValue = string | number
type CheckboxModel = boolean | readonly CheckboxValue[]
// A grid may mount thousands of rows against one array. Keep a single
// reset snapshot for that render, even if the owner mutates it in place later.
const snapshots = new WeakMap<readonly CheckboxValue[], readonly CheckboxValue[]>()
function initialValue(value:CheckboxModel) {
  if (typeof value === 'boolean') return value
  const snapshot = snapshots.get(value)
  if (snapshot) return snapshot
  const copy = [...value]
  snapshots.set(value,copy)
  queueMicrotask(() => snapshots.delete(value))
  return copy
}
type ResetHandler = (event:Event) => void
const checkboxResetRoots = new WeakMap<Node,{handlers:Set<ResetHandler>; dispatch:ResetHandler}>()
function subscribeToCheckboxReset(root:Node,handler:ResetHandler){
  let scope=checkboxResetRoots.get(root)
  if(!scope){
    const handlers=new Set<ResetHandler>()
    const dispatch=(event:Event)=>{for(const onReset of handlers)onReset(event)}
    scope={handlers,dispatch}
    checkboxResetRoots.set(root,scope)
    root.addEventListener('reset',dispatch,true)
  }
  const {handlers,dispatch}=scope
  handlers.add(handler)
  return ()=>{
    handlers.delete(handler)
    if(!handlers.size){
      root.removeEventListener('reset',dispatch,true)
      checkboxResetRoots.delete(root)
    }
  }
}
</script>

<script setup lang="ts" generic="T extends CheckboxModel = boolean">
import { computed, shallowRef, useId, watch, type PropType, type Ref } from 'vue'
import { roundRect, scaleOptics } from './glass/draw'
import { PRESS, pressedLens, saturate, sliderOptics, stepSpring, type Spring } from './glass/physics'
import type { GlassTokens } from './glass/tokens'
import { useGlassCanvas } from './glass/useGlassCanvas'
import { useToggleText, type Theme, type ToggleText } from './shared'

export type CheckboxProps = ToggleText & {
  /** The item in an array v-model, or the form value for a boolean control. */
  value?: CheckboxValue
  indeterminate?: boolean
  checked?: boolean
  onChange?: (checked: boolean) => void
  theme?: Theme
  /** Colour of the box while checked: a hex, rgb() or named colour, not a CSS variable. Defaults to the kit's blue. */
  color?: string
  shape?: 'rounded' | 'circle'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  /** Submits with the form around it under this name while checked. */
  name?: string
  /** Lens swell while pressed. */
  swell?: number
}

const boxSizes = { sm: 18, md: 22, lg: 28 }
// A 100-unit glass cap over a recessed box.
const BOX = 100
const MARGIN = { x: 40, top: 40, bottom: 120 }
// The cap overhangs the box and bends it at rest too, so the glass always reads as glass.
const CAP = 1.2
const REST_BEND = 0.55


const props = withDefaults(defineProps<Omit<CheckboxProps,'checked'|'onChange'>>(), { label:'Remember this device', shape:'rounded',size:'md',swell:1.18 })
// Keep the event type inferred from v-model: existing boolean-only
// consumers should not need an array branch in their update handlers.
const model: Ref<CheckboxModel> = defineModel<T>({ type:[Boolean, Array] as PropType<T>, default: () => true as T })
const item = computed(() => props.value ?? 'on')
const checked = computed(() => typeof model.value === 'boolean' ? model.value : model.value.includes(item.value))
function toggle() {
  const current = model.value
  if (typeof current === 'boolean') model.value = !current
  else model.value = checked.value ? current.filter(value => value !== item.value) : [...current,item.value]
}
const button = shallowRef<HTMLButtonElement>()
const initial = initialValue(model.value)
function restore() {
  const current = model.value
  if (typeof initial === 'boolean') {
    if (current !== initial) model.value = initial
  } else if (typeof current === 'boolean' || current.length !== initial.length || initial.some((value,i) => current[i] !== value)) {
    model.value = [...initial]
  }
}
watch([()=>button.value,()=>Boolean(props.name)],([control,named],_,cleanup)=>{
  if(!control || !named) return
  const root=control.getRootNode()
  if(root.nodeType!==9 && !(root.nodeType===11 && 'host' in root)) return
  let task:ReturnType<typeof setTimeout>|undefined
  let resets:{event:Event;form:HTMLFormElement;before:CheckboxModel}[]|undefined
  // Resolve the native owner when the form resets, including if this
  // component has moved to a different form in the same tree.
  const stop=subscribeToCheckboxReset(root,event=>{
    const form=control.form
    if(event.defaultPrevented || !form || event.target!==form) return
    // The target can be cleared after dispatch inside a shadow tree.
    const change={event,form,before:model.value}
    if(resets){resets.push(change);return}
    resets=[change]
    // Late listeners can cancel or supply an explicit controlled value.
    task=setTimeout(()=>{
      const accepted=resets?.reverse().find(entry=>!entry.event.defaultPrevented && entry.form===control.form)
      resets=undefined
      if(accepted && accepted.before===model.value) restore()
    },0)
  })
  cleanup(()=>{stop();clearTimeout(task);resets=undefined})
},{flush:'post'})
const pressed = shallowRef(false)
const id = useId()
const text = useToggleText(props, id)
const boxSize = computed(() => boxSizes[props.size])
const unit = computed(() => boxSize.value/BOX)
const sim = {fill:{x:checked.value?1:0,v:0} as Spring,press:{x:0,v:0} as Spring}
const { optical, canvasRef, invalidate } = useGlassCanvas(() => ({
  width:(BOX+MARGIN.x*2)*unit.value, height:(BOX+MARGIN.top+MARGIN.bottom)*unit.value, unit:unit.value, cursorLight:true,
    step(dt, reduced) {
      const s = sim
      if (reduced) {
        s.fill = { x: checked.value ? 1 : 0, v: 0 }
        s.press = { x: pressed.value ? 1 : 0, v: 0 }
        return false
      }
      const a = stepSpring(s.fill, checked.value ? 1 : 0, 18, 1, dt)
      const b = stepSpring(s.press, pressed.value ? 1 : 0, PRESS.omega, PRESS.zeta, dt)
      return a || b
    },
    draw(bg, _fg, tokens) {
      const box = boxSize.value
      const radius = props.shape === 'circle' ? BOX / 2 : 30
      const swell = props.swell
      const s = sim
      const x = MARGIN.x * unit.value
      const y = MARGIN.top * unit.value
      const r = (radius / BOX) * box
      // Recessed box, accent fill, then the mark — all beneath the glass.
      roundRect(bg, x, y, box, box, r)
      bg.fillStyle = tokens.well
      bg.fill()
      const p = saturate(s.fill.x)
      if (p > 0) {
        bg.save()
        bg.globalAlpha = p
        roundRect(bg, x, y, box, box, r)
        bg.fillStyle = props.color ?? tokens.accent
        bg.fill()
        drawMark(bg, p, x + box / 2, y + box / 2, box)
        bg.restore()
      }
      const scaled = scaleOptics(sliderOptics, (BOX * CAP * swell) / 120)
      const o = { ...scaled, restRefraction: scaled.refraction * REST_BEND, cornerRadius: radius * CAP * swell }
      const lens = pressedLens(s.press.x, { w: BOX * CAP, h: BOX * CAP }, { w: BOX * CAP * swell, h: BOX * CAP * swell }, 0, o)
      lens.radius = radius * (lens.hy / (BOX / 2))
      return { ...lens, x: MARGIN.x + BOX / 2, y: MARGIN.top + BOX / 2, stretchX: 1, stretchY: 1, shiftX: 0 }
    },
}))
watch([checked, pressed, () => props.color, () => props.theme, () => props.shape, unit], () => invalidate(), { flush:'post' })
function drawMark(ctx:CanvasRenderingContext2D, progress:number, cx:number, cy:number, b:number) {
      if (progress <= 0.02) return
      // The check stroke draws itself in as the fill arrives.
      const pts = [
        [-0.27, 0.02],
        [-0.08, 0.2],
        [0.29, -0.2],
      ].map(([px, py]) => [cx + px * b, cy + py * b])
      const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1])
      const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1])
      ctx.save()
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = b * 0.13
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.setLineDash([l1 + l2, l1 + l2])
      ctx.lineDashOffset = (l1 + l2) * (1 - progress)
      ctx.beginPath()
      ctx.moveTo(pts[0][0], pts[0][1])
      ctx.lineTo(pts[1][0], pts[1][1])
      ctx.lineTo(pts[2][0], pts[2][1])
      ctx.stroke()
      ctx.restore()
    }
</script>
<template>
  <div :data-theme="theme" class="inline-flex min-w-0 max-w-full items-start gap-3">
    <!-- A plain Tailwind install has no bg-muted token. The theme still wins over :where().
         Mark the unchecked edge even when that themed fill matches the card. -->
    <button ref="button" :id="id" type="button" role="checkbox" :aria-checked="indeterminate ? 'mixed' : checked" :aria-label="text.label" :aria-labelledby="text.labelledBy" :aria-describedby="text.describedBy"
      :class="!label && 'vitril-checkbox-touch'"
      :disabled="disabled" :style="{width:boxSize+'px',height:boxSize+'px',borderRadius:(shape==='circle' ? boxSize/2 : boxSize*.3)+'px'}"
      class="relative shrink-0 cursor-pointer bg-muted [:where(&[aria-checked=false])]:bg-neutral-500 [&[aria-checked=false]]:ring-1 [&[aria-checked=false]]:ring-inset [&[aria-checked=false]]:ring-[color:var(--muted-foreground,#737373)] forced-colors:border forced-colors:border-[ButtonText] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3291FF]"
      @click="toggle" @pointerdown="pressed=true" @pointerup="pressed=false" @pointerleave="pressed=false" @pointercancel="pressed=false">
      <!-- Match drawMark above without inheriting the surrounding font metrics. -->
      <svg v-if="checked || indeterminate" aria-hidden="true" viewBox="0 0 100 100" class="absolute inset-0 size-full text-white forced-colors:forced-color-adjust-none forced-colors:bg-[Highlight]! forced-colors:text-[color:HighlightText]" :style="{borderRadius:'inherit',background:color || '#3291FF'}">
        <path :d="indeterminate ? 'M23 50 H77' : 'M23 52 42 70 79 30'" fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <canvas v-if="optical" v-show="!indeterminate" ref="canvasRef" aria-hidden="true" class="pointer-events-none absolute" :style="{left:-MARGIN.x*unit+'px',top:-MARGIN.top*unit+'px',width:(BOX+MARGIN.x*2)*unit+'px',height:(BOX+MARGIN.top+MARGIN.bottom)*unit+'px'}" />
    </button>
    <input v-if="name && checked" type="hidden" :name="name" :value="item" :disabled="disabled" />
    <label v-if="label" :for="id" class="relative flex min-w-0 cursor-pointer flex-col wrap-anywhere justify-center select-none" :style="{minHeight:boxSize+'px'}">
      <span class="text-[13px] leading-5 font-medium text-neutral-900 dark:text-white">{{label}}</span>
      <span v-if="description" :id="id+'-description'" class="text-[12px] text-neutral-500">{{description}}</span>
    </label>
  </div>
</template>
<style>
/* Opt in only where a row reserves room on all sides of the bare glyph.
   Never claim neighboring pixels in densely packed grids by default. */
@media (pointer: coarse) {
  .vitril-checkbox-touch::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    translate: -50% -50%;
    inline-size: var(--vitril-checkbox-touch-size, 0px);
    block-size: var(--vitril-checkbox-touch-size, 0px);
  }
}
</style>
