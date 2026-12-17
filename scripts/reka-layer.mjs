// Reka UI 2.12.0 ESM only. Remove once a compatible stable release includes
// https://github.com/unovue/reka-ui/pull/3466 and correct viewport gutter handling.
// Never rewrite node_modules.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'

const slash = file => file.replaceAll('\\', '/')
const sha256 = source => createHash('sha256').update(source).digest('hex')
const original = 'f972ba1c9a3b0dbf24eeb6b8cd13235843ffb119ab781255e9b7cd8c818789df'
const originalScrollLock = '4d477aad5ad4622cf6d4172a8714dfb5edcaad1c28bfb9d75d60308b701e49fb'

// Both the standalone bridge and the split app build must apply the same
// verified fix. React to collection iteration, not to individual DOM keys.
export function verifiedReka(root) {
  const require = createRequire(join(root, 'package.json'))
  const manifest = realpathSync(require.resolve('reka-ui/package.json'))
  assert.equal(JSON.parse(readFileSync(manifest, 'utf8')).version, '2.12.0', 'Review new Reka version')
  const dist = dirname(manifest) + '/dist'
  const layer = slash(join(dist, 'DismissableLayer/DismissableLayer.js'))
  assert.equal(sha256(readFileSync(layer)), original, 'Unreviewed Reka DismissableLayer source')
  const scrollLock = slash(join(dist, 'shared/useBodyScrollLock.js'))
  assert.equal(sha256(readFileSync(scrollLock)), originalScrollLock, 'Unreviewed Reka useBodyScrollLock source')
  return { layer, scrollLock, entry: slash(join(dist, 'index.js')) }
}

export function repairLayer(source) {
  assert.equal(sha256(source), original, 'Unexpected Reka module transformation')
  const local = 'const localLayers = Array.from(layers.value);'
  const body = 'context.layersWithOutsidePointerEventsDisabled.has(layer)'
  assert.equal(source.split(local).length, 2)
  assert.equal(source.split(body).length, 2)
  const code = source.replace(local, local + '\n\t\t\tconst blockingLayers = Array.from(context.layersWithOutsidePointerEventsDisabled);')
    .replace(body, 'blockingLayers.includes(layer)')
  return { code, map: null, meta: { vitrilRekaRepair: original } }
}

// Root clientWidth measures the visible scrollbar, not the layout gutter
// that scrollbar-gutter: stable can reserve even after overflow is locked.
export function repairScrollLock(source) {
  assert.equal(sha256(source), originalScrollLock, 'Unexpected Reka scroll lock transformation')
  const once = (from, to) => {
    assert.equal(source.split(from).length, 2)
    source = source.replace(from, to)
  }
  once('const verticalScrollbarWidth = window.innerWidth - document.documentElement.clientWidth;',
    'const root = document.documentElement;\n\t\tconst verticalScrollbarWidth = window.innerWidth - root.clientWidth;')
  once('const scrollBody = context.scrollBody?.value;', [
    'const scrollBody = context.scrollBody?.value;',
    'const computedStyle = getComputedStyle(document.body);',
    'const previousPadding = computedStyle.paddingRight;',
    'const previousMargin = computedStyle.marginRight;',
    'const widthBefore = root.getBoundingClientRect().width;',
    'style.overflow = "hidden";',
    'const compensationWidth = Math.max(0, Math.min(verticalScrollbarWidth, root.getBoundingClientRect().width - widthBefore));',
  ].join('\n\t\t\t'))
  once('\t\t\t\tconst computedStyle = getComputedStyle(document.body);\n', '')
  // Explicit numbers, strings and false still bypass automatic compensation.
  once('${(Number.parseFloat(existing) || 0) + verticalScrollbarWidth}px', '${(Number.parseFloat(existing) || 0) + compensationWidth}px')
  once('padding === false ? void 0 : resolve(padding, computedStyle.paddingRight)',
    'padding === false || (padding === true && compensationWidth === 0) ? void 0 : resolve(padding, previousPadding)')
  once('margin === false ? void 0 : resolve(margin, computedStyle.marginRight)',
    'margin === false || (margin === true && compensationWidth === 0) ? void 0 : resolve(margin, previousMargin)')
  once('document.documentElement.style.setProperty("--scrollbar-width", `${verticalScrollbarWidth}px`);\n\t\t\tdocument.body.style.overflow = "hidden";',
    'root.style.setProperty("--scrollbar-width", `${compensationWidth}px`);')
  return { code: source, map: null, meta: { vitrilRekaScrollLock: originalScrollLock } }
}

// Rejoin the verified ESM graph instead of pulling the whole embedded bridge
// into the header. In a host that imports Reka directly this also keeps one
// Escape stack, pointer shield and focus scope for both component families.
export function vitrilLayers() {
  let reka
  const names = ['vitril', '@beiyuan324/vitril']
  const bridges = new Set()
  return {
    name: 'vitril:shared-layers',
    enforce: 'pre',
    config() {
      return {
        optimizeDeps: { exclude: ['reka-ui', ...names] },
        ssr: { noExternal: ['reka-ui', ...names] },
      }
    },
    configResolved(config) {
      reka = verifiedReka(config.root)
      bridges.add(slash(join(config.root, 'src/components/liquid-glass/reka-bridge.js')))
      const require = createRequire(join(config.root, 'package.json'))
      for (const name of names) {
        try {
          const pkg = require.resolve(name + '/package.json')
          bridges.add(slash(join(dirname(pkg), 'dist/reka-bridge.js')))
        } catch (error) {
          if (error.code !== 'MODULE_NOT_FOUND') throw error
        }
      }
    },
    resolveId(id, importer) {
      if (id === 'reka-ui') return reka.entry
      if (importer && id.endsWith('/reka-bridge.js') &&
          bridges.has(slash(resolve(dirname(importer), id)))) return reka.entry
    },
    load(id) {
      // Vite dev attaches ?v=… and may normalize the source-map trailer.
      // Read the pinned bytes before import analysis, as for production.
      const file = id.split('?', 1)[0]
      if (file === reka.layer) return repairLayer(readFileSync(file, 'utf8'))
      if (file === reka.scrollLock) return repairScrollLock(readFileSync(file, 'utf8'))
    },
    generateBundle() {
      // An entry with only standalone controls may legitimately omit Reka.
      if (this.getModuleInfo(reka.entry) || this.getModuleInfo(reka.layer)) {
        assert.equal(this.getModuleInfo(reka.layer)?.meta.vitrilRekaRepair, original,
          'Expected the verified Reka ESM layer in the build graph')
      }
      if (this.getModuleInfo(reka.scrollLock)) {
        assert.equal(this.getModuleInfo(reka.scrollLock)?.meta.vitrilRekaScrollLock, originalScrollLock,
          'Expected the verified Reka ESM scroll lock in the build graph')
      }
      for (const bridge of bridges) {
        assert.ok(!this.getModuleInfo(bridge), 'Vitril must not load a second popup stack')
      }
    },
  }
}
