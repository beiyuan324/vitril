import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue'

export type GlassCounterProps = {
  value: number
  follow?: boolean
  locales?: Intl.LocalesArgument
  format?: Intl.NumberFormatOptions
  className?: string
}

/**
 * Compatibility surface for pre-release consumers. Only stepDur and ease
 * apply to the single-text transition; the other fields are inert.
 */
export const REEL = {
  stepDur: 180,
  stagger: 0,
  ease: [0.2, 0, 0.2, 1] as readonly [number, number, number, number],
  sideScale: 1,
  sideOffset: 0,
  sideOpacity: 1,
  centerScale: 1,
  centerBlur: 0,
  anticDur: 0,
  anticScale: 1,
  anticLift: 0,
  landDur: 0,
  landPeak: 1,
}

const numeric = /^[+−-]?[0-9][0-9., \u00a0\u202f]*$/

export const GlassCounter = defineComponent({
  name: 'GlassCounter',
  props: {
    value: { type: Number, required: true },
    follow: Boolean,
    locales: [String, Array, Object] as PropType<Intl.LocalesArgument>,
    format: Object as PropType<Intl.NumberFormatOptions>,
    className: String,
  },
  setup(props) {
    // Use the same default on the server and client, regardless of host locale.
    const formatter = computed(() => new Intl.NumberFormat(props.locales ?? 'en-US', props.format))
    const text = computed(() => formatter.value.format(props.value))
    const output = ref<HTMLElement>()
    let motion: Animation | undefined
    let previousChange = -Infinity
    let visible = true
    let observer: IntersectionObserver | undefined
    let reduced: MediaQueryList | undefined

    function stop() {
      motion?.cancel()
      motion = undefined
    }

    onMounted(() => {
      const el = output.value
      const view = el?.ownerDocument.defaultView
      if (!el || !view || !el.animate) return
      reduced = view.matchMedia?.('(prefers-reduced-motion: reduce)')
      reduced?.addEventListener?.('change', stop)
      if (view.IntersectionObserver) {
        observer = new view.IntersectionObserver(entries => {
          visible = entries[entries.length - 1].isIntersecting
          if (!visible) stop()
        })
        observer.observe(el)
      }
    })
    onBeforeUnmount(() => {
      observer?.disconnect()
      reduced?.removeEventListener?.('change', stop)
      stop()
    })

    watch([text, () => props.value], ([label, value], [before, previous]) => {
      stop()
      const el = output.value
      const view = el?.ownerDocument.defaultView
      if (!el || !view || !el.animate || el.ownerDocument.hidden || !visible || reduced?.matches) return

      // During a drag, paint only the newest label. Never enqueue a tail of
      // animations or read geometry on each frame to catch up with input.
      const now = view.performance.now()
      const gap = now - previousChange
      previousChange = now
      const duration = Math.min(300, REEL.stepDur)
      if (!(duration > 0) || gap < duration || label === before || value === previous ||
          !numeric.test(label) || !numeric.test(before)) return

      const offset = props.follow && value < previous ? '-0.24em' : '0.24em'
      motion = el.animate([{ translate: '0 ' + offset }, { translate: '0 0' }], {
        duration,
        easing: 'cubic-bezier(' + REEL.ease.join(',') + ')',
      })
    }, { flush: 'post' })

    // One text node serves SSR and accessibility. Inherit the surrounding
    // paragraph direction so signs and currency follow the native Intl text.
    return () => h('span', {
      ref: output,
      class: props.className,
      'data-vitril-counter': '',
      style: { display: 'inline-block', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' },
    }, text.value)
  },
})

export default GlassCounter
