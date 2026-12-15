import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import * as kit from '@liquid-glass-local/vue'

assert.equal(typeof document, 'undefined')
assert.equal(typeof window, 'undefined')
const app = createSSRApp({ render: () => h('main', [
  h(kit.GlassButton, null, () => 'Save'),
  h(kit.RangeSlider, { label: 'Level', modelValue: 37 }),
  h(kit.GlassPopover, { label: 'Info' }, () => 'Profile'),
]) })
const html = await renderToString(app)
for (const token of ['Save', 'aria-valuenow="37"', 'Info', 'data-lg-ui']) assert.ok(html.includes(token), token)
const controls = await renderToString(createSSRApp({ render: () => h('main', [
  h(kit.GlassButton, null, () => 'Control'), h(kit.RangeSlider),
]) }))
assert.ok(!controls.includes('<canvas'), 'The default button and slider must not render optical canvases')
console.log(JSON.stringify(Object.keys(kit).sort()))
