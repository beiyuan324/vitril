// Build a single, tree-shaken copy for Vitril's Vue components. Do not mutate
// node_modules, a user's app, or global reactive state. Remove after Reka
// ships https://github.com/unovue/reka-ui/pull/3466 and handles retained viewport gutters.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, normalizePath } from 'vite'
import { verifiedReka, repairLayer, repairScrollLock } from './reka-layer.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const components = join(root, 'src/components/liquid-glass')
const deps = join(root, 'node_modules')
const read = path => readFileSync(path, 'utf8')
const digest = text => createHash('sha256').update(text).digest('hex')
const bridge = join(components, 'reka-bridge.js')
const notice = join(root, 'scripts/reka-bridge-notices.txt')
const publicAPI = read(join(components, 'reka-bridge.d.ts')).replaceAll('\r\n', '\n')
const reka = verifiedReka(root)

// The hash always covers the entire unminified runtime, including notices.
// --ensure is for repeated dev/build entry points. --check always rebuilds.
const expected = '7caa1551188db7ba853de07a4ab6657ddddd8f9d7a89cb4ff2d0e65a508fdd09'
const legalDigest = 'da65586b0ae3b844e3273e45cc700ec85a7251156caea2203c02e95e1763d6e4'
const declarationsDigest = 'f1d3b9e2adc56778d2274768df8fef4e8a1e24df049f8cab2a033464c099ad10'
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
  const patched = { layer: 0, scrollLock: 0 }
  const repair = {
    name: 'vitril:reka-verified-repairs',
    enforce: 'pre',
    resolveId(id) {
      if (id.endsWith('virtual:vitril-reka')) return '\0vitril-reka'
    },
    load(id) {
      if (id === '\0vitril-reka') return publicAPI
    },
    transform(source, id) {
      if (id === reka.layer) {
        patched.layer++
        return repairLayer(source)
      }
      if (id === reka.scrollLock) {
        patched.scrollLock++
        return repairScrollLock(source)
      }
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
  assert.deepEqual(patched, { layer: 1, scrollLock: 1 })
  assert.equal(result.output.length, 1)
  const [chunk] = result.output
  assert.deepEqual(chunk.imports, ['vue'])
  assert.deepEqual(chunk.dynamicImports, [])
  assert.match(chunk.code, /blockingLayers\.includes\(layer\)/)
  assert.match(chunk.code, /const compensationWidth = Math\.max\(0, Math\.min\(verticalScrollbarWidth, root\.getBoundingClientRect\(\)\.width - widthBefore\)\);/)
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
    'Reka UI 2.12.0 subset, modified for Vitril: DismissableLayer membership lookup and viewport scrollbar compensation.',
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
