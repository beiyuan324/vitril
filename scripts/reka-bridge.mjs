// Build a single, tree-shaken copy for Vitril's Vue components. Do not mutate
// node_modules, a user's app, or global reactive state. Remove after Reka
// ships https://github.com/unovue/reka-ui/pull/3466 in a compatible release.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, normalizePath } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const components = join(root, 'src/components/liquid-glass')
const deps = join(root, 'node_modules')
const read = path => readFileSync(path, 'utf8')
const digest = text => createHash('sha256').update(text).digest('hex')
const bridge = join(components, 'reka-bridge.js')
const notice = join(root, 'scripts/reka-bridge-notices.txt')
const publicAPI = read(join(components, 'reka-bridge.d.ts')).replaceAll('\r\n', '\n')
const version = JSON.parse(read(join(deps, 'reka-ui/package.json'))).version
assert.equal(version, '2.12.0', 'Review the new Reka release before rebuilding Vitril layers')
const modulePath = normalizePath(realpathSync(join(deps, 'reka-ui/dist/DismissableLayer/DismissableLayer.js')))
const originalDigest = 'f972ba1c9a3b0dbf24eeb6b8cd13235843ffb119ab781255e9b7cd8c818789df'
assert.equal(digest(read(modulePath)), originalDigest, 'Unreviewed Reka DismissableLayer source')

// The hash always covers the entire unminified runtime, including notices.
// --ensure is for repeated dev/build entry points. --check always rebuilds.
const expected = '8e305503921677a7f8000b46e1cba85ea81c3408c66cef5cdffbc7de1ef172f3'
const legalDigest = '7912473d8c3edc6a4c1f7d7d3076a6daeaab7161ad33750d71b15c3706daccf3'
const declarationsDigest = '26c411b752fa072d408ff5a030e35ab7ce0c2d41dd93cbb2eecfbedffd4588c1'
assert.equal(digest(publicAPI), declarationsDigest, 'Review Reka surface changes')
if (process.argv.includes('--ensure') && !process.argv.includes('--check') &&
    existsSync(bridge) && existsSync(notice) &&
    digest(read(bridge)) === expected && digest(read(notice)) === legalDigest) {
  console.log('Using verified Vitril Reka UI bridge: ' + expected)
} else {
  await generate()
}

async function generate() {
  // Apply the upstream change to the published ESM only. Neither the consumer
  // package nor the source registry uses a CJS runtime. Preserve tracked
  // iteration and stacking order without tracking each element as a Set key.
  let patched = 0
  const repair = {
    name: 'vitril:reka-3466',
    enforce: 'pre',
    resolveId(id) {
      if (id.endsWith('virtual:vitril-reka')) return '\0vitril-reka'
    },
    load(id) {
      if (id === '\0vitril-reka') return publicAPI
    },
    transform(source, id) {
      if (id !== modulePath) return
      assert.equal(digest(source), originalDigest)
      const local = 'const localLayers = Array.from(layers.value);'
      const body = 'context.layersWithOutsidePointerEventsDisabled.has(layer)'
      assert.equal(source.split(local).length, 2)
      assert.equal(source.split(body).length, 2)
      patched++
      const code = source.replace(local, local + '\n\t\t\tconst blockingLayers = Array.from(context.layersWithOutsidePointerEventsDisabled);')
        .replace(body, 'blockingLayers.includes(layer)')
      return { code, map: null }
    },
  }
  const [result] = await build({
    root, configFile: false, envFile: false, publicDir: false, logLevel: 'error',
    plugins: [repair],
    build: {
      target: 'es2022', write: false, minify: false,
      lib: {entry: 'virtual:vitril-reka', formats: ['es'], fileName: () => 'reka-bridge.js'},
      rollupOptions: { external: ['vue'], output: { inlineDynamicImports: true } },
    },
  })
  assert.equal(patched, 1)
  assert.equal(result.output.length, 1)
  const [chunk] = result.output
  assert.deepEqual(chunk.imports, ['vue'])
  assert.deepEqual(chunk.dynamicImports, [])
  assert.match(chunk.code, /blockingLayers\.includes\(layer\)/)
  assert.doesNotMatch(chunk.code, /layersWithOutsidePointerEventsDisabled\.has\(/)
  assert.ok(!chunk.code.includes(normalizePath(root)), 'A local path leaked into the output')

  // Derive notices from rendered code, not from all the optional dependencies
  // that the upstream barrel exports. Fail on new dependencies until reviewed.
  const packages = new Set()
  for (const [id, info] of Object.entries(chunk.modules)) {
    if (!info.renderedLength || id === '\0vitril-reka') continue
    const name = id.match(/\/node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1]
    assert.ok(name, 'Unexpected Reka input: ' + id)
    packages.add(name)
  }
  const licenses = new Map()
  for (const name of [...packages].sort()) {
    const manifest = JSON.parse(read(join(deps, name, 'package.json')))
    assert.equal(manifest.license, 'MIT', 'Check vendored license for ' + name)
    const license = read(join(deps, name, 'LICENSE')).replaceAll('\r\n', '\n').trim()
    assert.ok(!license.includes('*/'))
    if (!licenses.has(license)) licenses.set(license, [])
    licenses.get(license).push(name + '@' + manifest.version)
  }
  const notices = [
    'Reka UI 2.12.0 subset, modified for Vitril: DismissableLayer membership lookup.',
    'https://github.com/unovue/reka-ui/pull/3466',
    ...[...licenses].map(([text, names]) => '\n' + names.join(', ') + '\n' + text),
  ].join('\n') + '\n'
  const runtime = '/*! Generated by scripts/reka-bridge.mjs. Do not edit.\n' + notices + '*/\n' + chunk.code
  assert.equal(digest(notices), legalDigest, 'Unreviewed Reka licenses')
  assert.equal(digest(runtime), expected, 'Unreviewed Reka bridge output')
  for (const [file, content] of [[bridge, runtime], [notice, notices]]) {
    if (existsSync(file)) {
      const previous = read(file)
      if (process.argv.includes('--check')) assert.equal(digest(previous), digest(content), 'Stale ' + file)
      if (content === previous) continue
    }
    const scratch = file + '.' + process.pid
    writeFileSync(scratch, content)
    renameSync(scratch, file)
  }
  console.log('Verified Vitril Reka UI bridge: ' + expected)
}
