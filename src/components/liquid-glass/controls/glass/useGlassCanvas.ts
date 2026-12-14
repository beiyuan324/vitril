import { shallowRef, watch } from 'vue'
import { usesPerformanceGlass } from '../../render-budget'
import type { GlassViewHandle, GlassViewSpec, GlassViewStats } from './runtime'
export function useGlassCanvas(spec: () => GlassViewSpec) {
  const optical = !usesPerformanceGlass()
  const canvasRef = shallowRef<HTMLCanvasElement | null>(null)
  let handle: GlassViewHandle | undefined
  if (optical) watch(canvasRef, async (canvas, _, cleanup) => {
    if (!canvas) return
    let disposed = false
    cleanup(() => { disposed = true; handle?.dispose(); handle = undefined })
    try {
      const { getGlassRuntime } = await import('./runtime')
      const view = await (await getGlassRuntime()).createView(canvas, spec)
      if (disposed) view.dispose()
      else handle = view
    } catch (error) { console.warn('Liquid glass renderer unavailable', error) }
  }, { flush: 'post' })
  return { optical, canvasRef, invalidate: () => handle?.invalidate(),
    stats: (): GlassViewStats => handle?.stats() ?? { renders: 0, ms: 0 } }
}
