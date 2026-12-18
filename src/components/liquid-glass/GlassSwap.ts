import { Fragment, Text, defineComponent, h, isVNode, type VNodeChild } from 'vue'

function same(a: VNodeChild, b: VNodeChild): boolean {
  if (Object.is(a, b)) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]))
  if (!isVNode(a) || !isVNode(b) || a.type !== b.type || a.key !== b.key) return false
  const pa = a.props ?? {}, pb = b.props ?? {}
  for (const key of new Set([...Object.keys(pa), ...Object.keys(pb)])) {
    const x = pa[key], y = pb[key]
    if (typeof x === 'function' && typeof y === 'function') continue
    if ((typeof x !== 'object' || typeof y !== 'object') && !Object.is(x, y)) return false
    if (key === 'icon' && !Object.is(x, y)) return false
  }
  if (typeof a.children === 'string' || typeof b.children === 'string') return a.children === b.children
  return true
}

export const GlassSwap = defineComponent({
  name: 'GlassSwap',
  setup(_, { slots }) {
    let seen = false
    let previous: VNodeChild = null
    let turn = 0
    return () => {
      const content = slots.default?.() ?? []
      const next = content.length === 1 ? content[0] : content
      if (seen && !same(next, previous)) turn++
      previous = next
      seen = true
      if (turn === 0) return h(Fragment, null, content)
      if (content.length === 1 && content[0].type === Text) {
        const text = String(content[0].children ?? '')
        return h(Fragment, null, [
          h('span', { key: turn, 'aria-hidden': 'true' }, Array.from(text, (char, i) =>
            h('span', { key: i, 'data-glass-letter': '', style: { '--glass-c': i } }, char))),
          h('span', { class: 'sr-only' }, text),
        ])
      }
      return h('span', { key: turn, 'data-glass-in': '', style: { display: 'inline-flex', alignItems: 'inherit', gap: 'inherit', minWidth: 0 } }, content)
    }
  },
})
