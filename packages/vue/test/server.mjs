import assert from 'node:assert/strict'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import * as kit from 'vitril'

assert.equal(typeof document, 'undefined')
assert.equal(typeof window, 'undefined')
const app = createSSRApp({ render: () => h('main', [
  h(kit.GlassButton, null, () => 'Save'),
  h(kit.RangeSlider, { label: 'Level', modelValue: 37 }),
  h(kit.GlassPopover, { label: 'Info' }, () => 'Profile'),
]) })
const html = await renderToString(app)
for (const token of ['Save', 'aria-valuenow="37"', 'Info', 'data-lg-ui']) assert.ok(html.includes(token), token)
const amount = await renderToString(createSSRApp({
  render: () => h(kit.GlassCounter, { value: -1234.5, locales: 'de-DE', format: { style: 'currency', currency: 'EUR' } }),
}))
assert.equal(amount.replace(/<[^>]*>/g, ''), new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(-1234.5))
assert.ok(!amount.includes('aria-live'))
const controls = await renderToString(createSSRApp({ render: () => h('main', [
  h(kit.GlassButton, null, () => 'Control'), h(kit.RangeSlider),
]) }))
assert.ok(!controls.includes('<canvas'), 'The default button and slider must not render optical canvases')
const password = await renderToString(createSSRApp({ render: () =>
  h(kit.GlassPasswordInput, { modelValue: 'synthetic-package-ssr-value', name: 'fixture-password' }),
}))
assert.ok(password.includes('type="password"') && !password.includes('synthetic-package-ssr-value'),
  'The package must omit initial password values from server markup')
console.log(JSON.stringify(Object.keys(kit).sort()))
