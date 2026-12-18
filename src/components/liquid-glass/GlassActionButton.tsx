import { defineComponent, nextTick, onMounted, onScopeDispose, shallowRef, watch, type CSSProperties, type PropType, type VNodeChild } from 'vue'
import { GlassLayer, type GlassMaterial } from './glass-layer'
import { sweepFrom, sweepPage, type SWEEP, type SweepFrom } from './glass-sweep'

export type GlassActionState = 'idle' | 'pending' | 'success'

/** The page's turn on a success: `sweepPage`'s own options, with the action as its work. */
export type GlassActionSweep = {
  /**
   * Turns the page as the band leaves: a navigation, or a state update (flushed for you). It runs
   * inside a view transition, so the new page has to be there when it returns or resolves.
   * Left out, the band crosses the page as it is, and the button's success is what has changed.
   */
  change?: () => unknown
  /** Where the band comes from: a side of the screen, or `center`, a ring out of the button. Default: `SWEEP.from`. */
  from?: SweepFrom
  /** Four colours of your own (hex), from the back of the band's wake to its front; `null` is the kit's palette. Default: `SWEEP.colors`. */
  colors?: readonly string[] | null
  /** Numbers of `SWEEP` for this button's turn alone (a palette of its own, say), as `sweepPage` takes them. `from` and `colors` win over it. */
  tune?: Partial<typeof SWEEP>
}

export type GlassActionButtonProps = {
  /** The idle label; also the button's accessible name. */
  children: VNodeChild
  /** Runs on press. Return a promise to stay pending until it settles. */
  onAction: () => unknown
  /** Called when `onAction` throws or rejects; the button returns to idle. */
  onActionError?: (error: unknown) => void
  /** Label while `onAction` runs. Default: the idle label. */
  pendingLabel?: VNodeChild
  /** Label after `onAction` succeeds. Default: the idle label. */
  successLabel?: VNodeChild
  /** Replaces the idle label after a failure, until the next press: say what went wrong and that a press tries again. Default: the idle label. */
  errorLabel?: VNodeChild
  /** Milliseconds after a success before the droplet splits off again. 0 (default) stays merged. */
  resetAfter?: number
  /** Change it to return to idle: the droplet splits off again, and a running action's result is dropped. */
  resetKey?: unknown
  /** The droplet's idle icon. Default: an arrow. */
  icon?: VNodeChild
  /**
   * Turn the page on a success: the page leans in towards the button while the action runs (a
   * second and a half at the least, `SWEEP.gather`), then a band of colour crosses the screen and
   * the success lands behind it, with whatever `change` did to the page. `true` is the band alone.
   * Where no sweep can play (reduced motion, no WebGL, no view transitions) the button behaves as
   * it does without it, and `change` is still called. One per app, not one per button.
   */
  sweep?: boolean | GlassActionSweep
  material?: GlassMaterial
  size?: 'sm' | 'md' | 'lg'
  /** Clear glass: how much tint covers the backdrop (0–1). */
  tint?: number
  className?: string
}

// The droplet is as tall as the button. Apart, the body keeps 1.625 × that free at its end
// (droplet + gap); merged, just the icon's slot (below). The difference is a spacer that springs
// closed (a child, so the glass re-reading the host's colours never cuts its transition).
const sizes = {
  sm: { host: 'h-8 pl-4 text-[13px]', drop: 'size-8 [&_svg]:size-3.5', apart: 52, merged: 30, cap: 32 },
  md: { host: 'h-10 pl-5 text-sm', drop: 'size-10 [&_svg]:size-4', apart: 65, merged: 36, cap: 40 },
  lg: { host: 'h-12 pl-6 text-[15px]', drop: 'size-12 [&_svg]:size-[18px]', apart: 78, merged: 42, cap: 48 },
}
// Merged, the icon is no longer a droplet of its own: it sits by the label as an icon in a
// button does. What is drawn of it ends 5/6 of the left padding from the edge (16 → 13,
// 20 → 17, 24 → 20: a round end needs less room beside an icon than beside text) and starts a
// third of the left padding after the label. `merged` is that slot, measured on the icon's box
// (what is drawn sits an eighth of it inside); the icon moves this far in from the droplet's centre.
const MERGED_SHIFT = 3

const fallback: Record<GlassMaterial, string> = {
  // Text follows the glass's own tone once it draws, so it reads on any backdrop.
  clear:
    'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
  tinted: '',
}

// Letter by letter: each letter takes 0.25s on a strong ease-out (Emil Kowalski's timing) and
// starts 0.01s after the one before it, whatever the page's tempo.
const LETTER = { duration: 0.25, gap: 0.01 }
// A label in one piece takes 0.25s (glass-in, at the quick tempo the host always has); the check has drawn itself 0.54s in (glass-draw).
const RISE = 0.25
const CHECK = 0.54
// On a success the glass stays swollen until the label and the check are in, and this much longer (seconds).
const SUCCESS_WAIT = 0.6
const LETTERS_CSS = `
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-letter]{animation:glass-fade .15s ease-out both}}
`

// The label's box fades out at its edges instead of cutting what is in it (a letter's blur).
const fade = (to: string) => `linear-gradient(${to},transparent,#000 8px,#000 calc(100% - 8px),transparent)`
const LABEL_MASK: CSSProperties = {
  maskImage: `${fade('to right')},${fade('to bottom')}`,
  maskComposite: 'intersect',
  WebkitMaskImage: `${fade('to right')},${fade('to bottom')}`,
  WebkitMaskComposite: 'source-in',
}

// When the action succeeds the glass swells once (GlassLayer's `pulse`): the label and the icon stretch with it.
const BEND: CSSProperties = { scale: 'var(--glass-bend, 1)' }

const ease = 'duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none'

const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
// Optically centred: the head carries the weight, so the arrow sits one unit left of the
// box centre and reads as centred in the droplet.
const Arrow = () => (
  <svg {...svg} stroke-width="2">
    <path d="M4 12h14" />
    <path d="m11 5 7 7-7 7" />
  </svg>
)
const Spinner = () => (
  <svg {...svg} stroke-width="2.5" data-glass-spin="">
    <path d="M21 12a9 9 0 1 1-6.22-8.56" />
  </svg>
)
const Check = () => (
  <svg {...svg} stroke-width="2.5">
    <path data-glass-draw="" d="M4.5 12.75l6 6 9-13.5" />
  </svg>
)


export const GlassActionButton = defineComponent({
  name:'GlassActionButton',
  props: {
    label:{ type:String, required:true }, onAction:{ type:Function as PropType<() => unknown>, required:true },
    onActionError:Function as PropType<(err:unknown) => void>, pendingLabel:String,successLabel:String,errorLabel:String,
    resetAfter:{type:Number,default:0}, resetKey:null,
    sweep:[Boolean,Object] as PropType<boolean|GlassActionSweep>,
    material:{type:String as PropType<GlassMaterial>,default:'clear'},
    size:{type:String as PropType<'sm'|'md'|'lg'>,default:'md'},
    tint:Number,disabled:Boolean,type:{type:String as PropType<'button'|'submit'|'reset'>,default:'button'},
  },
  setup(props, {slots}) {
    const phase = shallowRef<GlassActionState>('idle')
    const didFail = shallowRef(false), changed = shallowRef(false), pulses = shallowRef(0)
    const width = shallowRef<number>(), sizer = shallowRef<HTMLSpanElement | null>(null)
    let alive = true, runId = 0
    let ro: ResizeObserver | undefined
    onMounted(() => {
      const el = sizer.value
      if (el) {
        ro = new ResizeObserver(() => width.value = el.offsetWidth)
        ro.observe(el)
      }
      if (!document.getElementById('liquid-glass-letters')) {
        const css = document.createElement('style')
        css.id = 'liquid-glass-letters'; css.textContent = LETTERS_CSS
        document.head.append(css)
      }
    })
    onScopeDispose(() => { alive=false; ro?.disconnect() })
    watch([phase, () => props.resetAfter], ([state, ms], _, cleanup) => {
      if (state === 'success' && ms) {
        const id = setTimeout(() => phase.value='idle', ms)
        cleanup(() => clearTimeout(id))
      }
    })
    watch(() => props.resetKey, () => { runId++; phase.value='idle'; didFail.value=false })
    function run(event:MouseEvent) {
      const host = event.currentTarget as HTMLButtonElement
      if (phase.value!=='idle' || props.disabled) {
        // aria-disabled keeps focus but does not protect newly edited fields.
        if (host.type==='reset' && host.form) event.preventDefault()
        return
      }
      const id = ++runId
      const current = () => alive && id===runId
      changed.value=true; didFail.value=false; phase.value='pending'
      const work = Promise.resolve().then(props.onAction)
      const land = () => { if(current()) {phase.value='success'; pulses.value++} }
      const fail = (error:unknown) => {
        if(!current())return
        phase.value='idle'
        didFail.value=true
        props.onActionError?.(error)
      }
      const turn = props.sweep===true ? {} : props.sweep || null
      if(!turn) { void work.then(land, fail); return }
      const change = async () => {
        // Resets and unmounts invalidate the page turn as well as the label.
        if(!current())return
        land()
        const result = await turn.change?.()
        await nextTick()
        return result
      }
      const from = sweepFrom(host, turn.from)
      if(props.material==='clear') from.under=null
      if(sweepPage({...from,colors:turn.colors,tune:turn.tune,work,change})) void work.catch(fail)
      else void work.then(change, fail)
    }
    return () => {
      const {pendingLabel,successLabel,errorLabel,disabled,material,tint,type,size} = props
      const children = props.label, icon = slots.icon?.(), className = ''
      const s = sizes[size], state = phase.value, failed = didFail.value, touched = changed.value, landed=pulses.value, labelWidth = width.value
      const label = state === 'pending' ? (pendingLabel ?? children) : state === 'success' ? (successLabel ?? children) : failed ? (errorLabel ?? children) : children
  const swap = touched ? { 'data-glass-in': '' } : {}
  // Plain text changes letter by letter: each letter is its own element, in a queue.
  const spelled = typeof label === 'string'
  // How long the success swell holds: the label's own entrance (the check's, if longer), then the wait.
  const entrance = !touched ? 0 : spelled ? LETTER.duration + LETTER.gap * Math.max(0, Array.from(label).length - 1) : RISE
  const swollen = Math.max(entrance, touched ? CHECK : 0) + SUCCESS_WAIT
  return (
    <button
      type={type}
      data-glass-host=""
      // Always the quick tempo: the label and the check come in over 250 ms on a strong ease-out.
      data-glass-tempo="quick"
      data-state={state}
      aria-busy={state === 'pending'}
      aria-disabled={state !== 'idle' || undefined}
      disabled={disabled}
      onClick={run}
      style={{ paddingRight: `${s.merged}px` }}
      class={`inline-flex [--spacing:4px] shrink-0 cursor-pointer items-center rounded-full font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default ${s.host} ${fallback[material]} ${className}`}
    >
      <GlassLayer material={material} tint={tint} droplet={state === 'idle' ? 'apart' : 'merged'} pulse={landed} pulseHold={swollen} />
      {/* The label's box is 16px larger than the text on every side and fades out over its outer
          8px: a letter's blur has room, and is never cut off at a hard edge. */}
      <span aria-hidden="true" class={`relative -m-4 box-content inline-flex overflow-hidden p-4 transition-[width] ${ease}`} style={{ width: labelWidth === undefined ? undefined : `${labelWidth}px`, ...LABEL_MASK, ...BEND }}>
        <span ref={sizer} class="invisible absolute">
          {label}
        </span>
        {spelled ? (
          <span key={state}>
            {Array.from(label, (char, i) => (
              <span key={i} {...(touched ? { 'data-glass-letter': '' } : {})} style={{ '--glass-c': i } as CSSProperties}>
                {char}
              </span>
            ))}
          </span>
        ) : (
          <span key={state} {...swap}>
            {label}
          </span>
        )}
      </span>
      <span aria-hidden="true" class={`shrink-0 transition-[width] ${ease}`} style={{ width: state === 'idle' ? `${s.apart - s.merged}px` : '0px' }} />
      {/* Divider for the plain CSS look; hidden once the glass draws the droplet itself. */}
      {state === 'idle' && (
        <span aria-hidden="true" data-glass-fallback="" class="pointer-events-none absolute inset-y-2 w-px bg-current opacity-20" style={{ right: `${s.cap}px` }} />
      )}
      <span aria-hidden="true" data-glass-drop="" class={`pointer-events-none absolute top-0 right-0 flex items-center justify-center transition-[translate] [&_svg]:shrink-0 ${ease} ${s.drop}`} style={{ ...BEND, translate: state === 'idle' ? undefined : `${-MERGED_SHIFT}px` }}>
        <span key={state} class="flex" {...swap}>
          {state === 'pending' ? <Spinner /> : state === 'success' ? <Check /> : (icon ?? <Arrow />)}
        </span>
      </span>
      <span class="sr-only">{children}</span>
      <span role="status" class="sr-only">
        {state === 'pending' ? (pendingLabel ?? '') : state === 'success' ? (successLabel ?? '') : failed ? (errorLabel ?? '') : ''}
      </span>
    </button>
  )
    }
  },
})
export default GlassActionButton
