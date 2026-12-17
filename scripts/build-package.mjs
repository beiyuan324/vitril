import { publicLayers } from './public-layers.mjs'
import './ensure-reka.mjs'
import { execFileSync } from 'node:child_process'
import { copyFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, normalizePath } from 'vite'
import vue from '@vitejs/plugin-vue'
import jsx from '@vitejs/plugin-vue-jsx'
import tailwind from '@tailwindcss/vite'
import ts from 'typescript'

const root = fileURLToPath(new URL('../', import.meta.url))
const src = join(root, 'src/components/liquid-glass')
const pkg = join(root, 'packages/vue')
const dist = join(pkg, 'dist')
const read = path => readFileSync(path, 'utf8')

// Tag class-bearing VNode props once, in the package build only. This covers
// compiled templates, JSX, h(), cloneVNode and portalled Reka content. Do not
// set attributes at runtime, wrap controls, or reset the consumer's own DOM.
const markers = {
  name: 'glass:mark-ui',
  enforce: 'post',
  transform(code, id) {
    if (id.endsWith('/reka-bridge.js') || !id.startsWith(normalizePath(src) + '/') || id.includes('type=style') || !code.includes('class')) return
    const file = ts.createSourceFile(id, code, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS)
    const positions = []
    function visit(node) {
      if (ts.isPropertyAssignment(node) && node.name.text === 'class' &&
          !ts.isObjectLiteralExpression(node.initializer)) positions.push(node.getStart(file))
      ts.forEachChild(node, visit)
    }
    visit(file)
    for (const pos of positions.reverse()) code = code.slice(0, pos) + '"data-lg-ui":"",' + code.slice(pos)
    return { code, map: null }
  },
}

// Tailwind's theme is local too: no settings on :root, no global .flex,
// .hidden, .absolute etc. Zero specificity preserves the cascade of variants.
const scope = {
  postcssPlugin: 'glass:scope',
  Once(sheet) {
    sheet.walkAtRules('layer', layer => {
      if (layer.params === 'glass-theme' || layer.params === 'properties') {
        layer.walkRules(rule => { rule.selector = ':where([data-lg-ui])' })
      } else if (layer.params === 'glass-utilities') {
        for (const rule of layer.nodes) {
          if (rule.type === 'rule') rule.selectors = rule.selectors.map(s => ':where([data-lg-ui])' + s)
        }
      }
    })
  },
}

await build({
  root, configFile: false, publicDir: false, envFile: false, logLevel: 'warn',
  define: { __VITRIL_PACKAGE__: 'true' },
  plugins: [vue(), jsx(), tailwind(), markers],
  css: { postcss: { plugins: [scope] } },
  build: {
    outDir: dist, emptyOutDir: true, target: 'es2022', cssCodeSplit: false,
    lib: {
      entry: { index: join(pkg, 'entry.ts') },
      formats: ['es'], cssFileName: 'style',
    },
    rollupOptions: {
      external: ['vue', 'reka-ui'],
      output: {
        preserveModules: true, preserveModulesRoot: src, entryFileNames: '[name].js',
      },
    },
  },
})

execFileSync(process.execPath, [join(root, 'node_modules/vue-tsc/bin/vue-tsc.js'), '-p', join(pkg, 'tsconfig.json')], { stdio: 'inherit' })
// TypeScript's NodeNext resolver requires explicit ESM suffixes. In particular,
// "./GlassButton.vue.js" resolves to the generated GlassButton.vue.d.ts; the
// user does not need a wildcard Vue shim, vue-tsc or allowImportingTsExtensions.
const types = join(dist, 'types')
for (const name of readdirSync(types, { recursive: true })) {
  if (!name.endsWith('.d.ts')) continue
  const path = join(types, name)
  const text = read(path).replace(/((?:from\s+|import\()["'])(\.{1,2}\/[^"']+)(["'])/g, (_, prefix, source, quote) => {
    if (!resolve(dirname(path), source).startsWith(types + sep)) throw new Error('External type reference: ' + source)
    return prefix + source + '.js' + quote
  })
  writeFileSync(path, text)
}
writeFileSync(join(dist, 'style.css.d.ts'), 'export {}\n')
copyFileSync(join(root, 'LICENSE'), join(pkg, 'LICENSE'))
// Keep the Node-only Vite adapter outside the Vue and browser entry graphs.
writeFileSync(join(dist, 'vite.js'), publicLayers)
copyFileSync(join(root, 'scripts/vitril-layers.d.mts'), join(dist, 'vite.d.ts'))

// Keep full upstream notices even if the bundler strips source comments.
// Do not accidentally reintroduce the old adaptation in code or declarations.
for (const path of [join(src, 'GlassCounter.ts'), join(dist, 'GlassCounter.js'), join(types, 'GlassCounter.d.ts')]) {
  if (/t-reel-(?:col|digit|sizer)|spinning-counter|transitions\.dev/i.test(read(path))) {
    throw new Error('Review legacy counter material: ' + path)
  }
}
const notices = [read(join(pkg, 'credits.txt')), read(join(root, 'scripts/reka-bridge-notices.txt'))]
for (const file of ['glass-wave-model.ts', 'glass-wave-renderer.ts']) {
  const header = read(join(src, file)).split('\n\n')[0]
  if (!header.includes('MIT License. Copyright (c) 2026 Jakub Antalik.')) throw new Error('Check ' + file + ' notice')
  notices.push(header)
}
notices.push('Tailwind CSS (compiled utilities)\n' + read(join(root, 'node_modules/tailwindcss/LICENSE')))
writeFileSync(join(pkg, 'NOTICE.txt'), notices.join('\n\n'))
console.log('Built local ESM, declarations and stylesheet in packages/vue/dist')
