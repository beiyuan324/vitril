import { defineAsyncComponent, nextTick, shallowRef } from 'vue'
import { createToaster } from '../components/liquid-glass/toast'

const Unavailable = { render: () => null }
type Content = typeof import('./DocExampleContent')

export function createDocPreviewContent(key: string) {
  const failed = shallowRef(false)
  let request: Promise<Content | null> | undefined

  function load() {
    return request ??= import('./DocExampleContent').catch(async error => {
      if (import.meta.env.SSR) throw error
      failed.value = true
      console.error('Could not load interactive documentation examples.', error)
      // Remove the inert snapshot before Vue resolves its async hydration
      // wrapper. The fallback itself must not be treated as an example mount.
      await nextTick()
      return null
    })
  }

  return {
    key,
    failed,
    bottomToaster: key.endsWith(':toast') ? createToaster() : undefined,
    Example: defineAsyncComponent(() => load().then(content => content?.DocExample ?? Unavailable)),
    Tempo: defineAsyncComponent(() => load().then(content => content?.Switch ?? Unavailable)),
  }
}
