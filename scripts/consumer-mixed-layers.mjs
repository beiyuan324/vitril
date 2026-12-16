import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, preview } from 'vite'

// Run inside the clean consumer, resolving both Vitril entry points from the
// actual npm tarball. Never provide the plugin to the ordinary install test.
export async function verifyMixedLayers({ browser, dir, config, vuePlugin, packageName }) {
  const fixture = readFileSync(new URL('./fixtures/Mixed.vue', import.meta.url), 'utf8')
  writeFileSync(join(dir, 'Mixed.vue'), fixture.replace("'vitril'", "'" + packageName + "'"))
  const adapter = join(dir, 'adapter.mjs')
  writeFileSync(adapter, "export * from '" + packageName + "/vite'")
  const api = await import(pathToFileURL(adapter).href)
  assert.deepEqual(Object.keys(api), ['vitrilLayers'])
  const { vitrilLayers } = api
  const entry = join(dir, 'mixed-server.mjs')
  writeFileSync(entry, `
    import { h, createSSRApp } from 'vue'
    import { renderToString } from 'vue/server-renderer'
    import Mixed from './Mixed.vue'
    export const render = reverse => renderToString(createSSRApp({ render: () => h(Mixed, { reverse }) }))
  `)
  const ssr = await build({ ...config, plugins: [vitrilLayers(), vuePlugin],
    build: { ssr: entry, outDir: 'mixed-ssr' } })
  const serverEntry = ssr.output.find(chunk => chunk.isEntry).fileName
  const { render } = await import(pathToFileURL(join(dir, 'mixed-ssr', serverEntry)).href)
  for (const reverse of [false, true]) assert.match(await render(reverse), /Outer/)
  writeFileSync(join(dir, 'main.ts'), `
    import { createApp } from 'vue'
    import '${packageName}/style.css'
    import Mixed from './Mixed.vue'
    createApp(Mixed, { reverse: location.search === '?reverse' }).mount('#app')
  `)
  const outDir = 'mixed-dist'
  const client = await build({ ...config, plugins: [vitrilLayers(), vuePlugin], build: { outDir } })
  const modules = client.output.flatMap(chunk => Object.keys(chunk.modules ?? {}))
  assert.equal(modules.filter(id => id.endsWith('/DismissableLayer/DismissableLayer.js')).length, 1)
  assert.ok(!modules.some(id => id.endsWith('/reka-bridge.js')))
  const server = await preview({ ...config, build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
  try {
    for (const suffix of ['', '?reverse']) {
      const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 850, height: 680 } })
      const errors = []
      page.setDefaultTimeout(5000)
      page.on('pageerror', e => errors.push(e.message))
      try {
        await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/' + suffix)
        const button = name => page.getByRole('button', { name, exact: true })
        const check = async (count, target) => {
          await (await page.waitForFunction(([count, target]) =>
            document.querySelectorAll('[role="dialog"]').length === count &&
            (getComputedStyle(document.body).pointerEvents === 'none') === (count > 0) &&
            document.activeElement?.textContent?.includes(target), [count, target])).dispose()
        }
        await button('Outer').click()
        for (const outside of [false, true]) {
          await button('Inner').click()
          await check(2, 'Close inner')
          if (outside) await button('Outside inner').click()
          else await page.keyboard.press('Escape')
          await check(1, outside ? 'Outside inner' : 'Inner')
        }
        await page.keyboard.press('Escape')
        await check(0, 'Outer')
        assert.deepEqual(errors, [])
      } finally { await page.close() }
    }
    console.log('PASS: optional Vite adapter shares one Reka layer graph in both nesting directions; SSR, Escape, outside dismissal and body locks')
  } finally { await server.close() }
}
