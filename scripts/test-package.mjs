import { publicLayers } from './public-layers.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { packagePolicy } from './release-guards.mjs'
import { verifyMixedLayers } from './consumer-mixed-layers.mjs'
import { verifyPopupCollection } from './consumer-popup-gc.mjs'
import { execFileSync } from 'node:child_process'
import { appendFileSync, cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build, preview } from 'vite'
import vue from '@vitejs/plugin-vue'
import { chromium } from 'playwright'
import bundled from '@sparticuz/chromium'
import ts from 'typescript'

const root = fileURLToPath(new URL('../', import.meta.url))
const pkg = join(root, 'packages/vue')
const read = path => readFileSync(path, 'utf8')
const json = path => JSON.parse(read(path))
const source = json(join(pkg, 'package.json'))
const args = process.argv.slice(2).filter(arg => arg !== '--save-tarball')
const github = args[0] === '--github'
assert.equal(args.length, github ? 2 : 0, 'Usage: test-package.mjs [--github X.Y.Z] [--save-tarball]')

const upstreamLicenseName = 'LICENSE-UPSTREAM.txt'
const upstreamReference = [
  'Based on Bilal Abdullah Gürşen, Liquid Glass UI at ce60ac1 (MIT, see LICENSE).',
  'https://github.com/bilalgursen/liquid-glass/tree/ce60ac1',
].join('\n')
const optionalUpstreamLink = /bilalgursen(?:\/|%2f)liquid-glass\b/i
// Exact upstream LICENSE at ce60ac1563d41a28db965233eeb793e6608b7774.
// Keep the source-side provenance above; only the scoped archive omits the link.
function upstreamLicense() {
  const license = readFileSync(join(root, 'scripts/fixtures/upstream-liquid-glass-ce60ac1.MIT.txt'))
  assert.equal(createHash('sha256').update(license).digest('hex'),
    'd2efc5797d974d50e4a7e6270bd6564be163ce3406d58398c5ddbc886e08d669',
    'Original upstream MIT notice changed')
  return license
}

// Generate only a local candidate. npm's private flag forbids *all* uploads,
// including private registries, so never mutate the source development manifest.
function githubCandidate(version) {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
  assert.ok(version !== '0.0.0' && version.split('.').every(v => Number.isSafeInteger(Number(v))))
  assert.equal(packagePolicy({
    root: json(join(root, 'package.json')), manifest: source,
    credits: read(join(pkg, 'credits.txt')), readme: read(join(pkg, 'README.md')),
  }, true), 'development')
  return {
    ...source, name: '@beiyuan324/vitril', version, private: false,
    description: 'Vue 3 liquid-glass controls, surfaces and overlays.',
    files: [...source.files, upstreamLicenseName],
    publishConfig: { access: 'restricted', registry: 'https://npm.pkg.github.com/' },
    repository: { type: 'git', url: 'git+https://github.com/beiyuan324/vitril.git', directory: 'packages/vue' },
  }
}
function privateNotice() {
  const notice = read(join(pkg, 'NOTICE.txt'))
  const credits = read(join(pkg, 'credits.txt'))
  assert.ok(notice.startsWith(credits))
  const pending = 'The source and distribution review of this replacement is still pending;\nthis notice does not authorize publication.'
  assert.ok(credits.startsWith('Vitril — local development package') && credits.includes(pending))
  assert.equal(credits.split(upstreamReference).length, 2, 'Expected one optional upstream project reference')
  assert.match(credits, /^Counter redistribution review: pending$/m)
  // Only clarify the audience and this optional project reference; keep the
  // complete third-party notices, including their provenance URLs.
  return credits.replace('Vitril — local development package', [
    'Vitril — @beiyuan324/vitril for private GitHub Packages only.',
    'Do not distribute without explicit maintainer approval of this source and archive.',
    'Neither a local build nor a technical review grants redistribution rights.',
  ].join('\n')).replace('Counter redistribution review: pending', 'Public npm — Counter redistribution review: pending')
    .replace(pending, 'Public npm source approval remains pending. Private acceptance does not authorize public distribution.')
    .replace(upstreamReference, 'Based on Bilal Abdullah Gürşen, Liquid Glass UI at ce60ac1 (MIT; see ' + upstreamLicenseName + ').')
    + notice.slice(credits.length)
}
const meta = github ? githubCandidate(args[1]) : source
const dir = mkdtempSync(join(tmpdir(), 'vitril-consumer-'))
const run = (cmd, args, stdio = ['ignore', 'pipe', 'inherit']) =>
  execFileSync(cmd, args, { cwd: dir, stdio, encoding: 'utf8', env: { ...process.env, NODE_PATH: '' } })
const npm = (...args) => run('npm', [...args, '--offline', '--ignore-scripts', '--no-fund', '--no-audit'])

// Repack only the locked runtime dependency closure. Point a temporary
// lockfile at these local tarballs so npm ci starts from an empty cache
// without source-tree symlinks, network access or dependency lifecycle scripts.
const lock = json(join(root, 'package-lock.json')).packages
const runtime = {}
function seedRuntime(name, parent = '') {
  const local = join(parent, 'node_modules', name)
  const path = existsSync(join(root, local, 'package.json')) ? local : join('node_modules', name)
  if (runtime[path]) return
  const info = lock[path]
  assert.equal(info.version, json(join(root, path, 'package.json')).version)
  runtime[path] = info
  for (const child of Object.keys(info.dependencies ?? {})) seedRuntime(child, path)
}

function exportsOf(path) {
  const file = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest)
  const runtime = [], types = []
  for (const statement of file.statements.filter(ts.isExportDeclaration)) {
    for (const entry of statement.exportClause.elements) {
      const names = statement.isTypeOnly || entry.isTypeOnly ? types : runtime
      names.push(entry.name.text)
    }
  }
  return { runtime: runtime.sort(), types: types.sort() }
}

let browser, server
try {
  const stage = github ? mkdtempSync(join(dir, 'github-')) : pkg
  if (github) {
    writeFileSync(join(stage, 'NOTICE.txt'), privateNotice())
    writeFileSync(join(stage, upstreamLicenseName), upstreamLicense())
    for (const file of ['dist', 'LICENSE']) {
      cpSync(join(pkg, file), join(stage, file), { recursive: true })
    }
    writeFileSync(join(stage, 'package.json'), JSON.stringify(meta, null, 2) + '\n')
    const usage = read(join(pkg, 'README.md')).split('Vue is a peer,')[1]?.split('See LICENSE and NOTICE.txt')[0]
    assert.ok(usage?.includes("'vitril/vite'"))
    writeFileSync(join(stage, 'README.md'), [
      '# Vitril', '', 'Distribute only via private GitHub Packages after explicit maintainer acceptance',
      'of this source and archive. Public npm source approval remains pending.', '',
      'Authenticate to GitHub Packages and configure `@beiyuan324:registry=https://npm.pkg.github.com`.',
      '', '```sh', 'npm install ' + meta.name + '@' + meta.version, '```', '',
      'Vue is a peer,' + usage.replace(/'vitril(?=['/])/g, "'" + meta.name) + 'See LICENSE and NOTICE.txt for third-party credits.', '',
    ].join('\n'))
  }
  const [tar] = JSON.parse(npm('pack', stage, '--json'))
  if (github) rmSync(stage, { recursive: true })
  assert.ok(['vitril', '@beiyuan324/vitril'].includes(meta.name))
  assert.equal(tar.name, meta.name)
  const base = meta.name === 'vitril' ? 'vitril' : 'beiyuan324-vitril'
  assert.equal(tar.filename, `${base}-${meta.version}.tgz`)
  const paths = tar.files.map(f => f.path)
  for (const path of paths) {
    if (github && path === upstreamLicenseName) continue
    assert.match(path, /^(?:package\.json|README\.md|LICENSE|NOTICE\.txt|dist\/[\w./-]+\.(?:js|d\.ts|css))$/)
    assert.doesNotMatch(path, /(?:^|\/)(?:\.|site|docs|test|scripts|node_modules|public|demo)/i)
  }
  const required = ['LICENSE', 'NOTICE.txt', 'README.md', 'dist/index.js', 'dist/style.css', 'dist/types/index.d.ts']
  for (const file of github ? [...required, upstreamLicenseName] : required) {
    assert.ok(paths.includes(file), 'Missing file: ' + file)
  }
  console.log('Packed', tar.filename, tar.size, 'bytes /', paths.length, 'files', tar.integrity)
  const vueVersion = json(join(root, 'node_modules/vue/package.json')).version
  const consumer = {
    name: 'glass-consumer', private: true, type: 'module',
    dependencies: { vue: vueVersion, [meta.name]: 'file:' + tar.filename },
  }
  writeFileSync(join(dir, 'package.json'), JSON.stringify(consumer))
  seedRuntime('vue')
  seedRuntime('reka-ui')
  const pathsToPack = Object.keys(runtime)
  const dependencies = JSON.parse(npm('pack', '--json', ...pathsToPack.map(path => join(root, path))))
  assert.equal(dependencies.length, pathsToPack.length)
  for (const path of pathsToPack) {
    const target = json(join(root, path, 'package.json'))
    const packed = dependencies.find(d => d.name === target.name && d.version === target.version)
    runtime[path] = { ...runtime[path], resolved: 'file:' + packed.filename, integrity: packed.integrity }
  }
  runtime['node_modules/' + meta.name] = { ...meta, resolved: 'file:' + tar.filename, integrity: tar.integrity }
  writeFileSync(join(dir, 'package-lock.json'), JSON.stringify({ lockfileVersion: 3, packages: { '': consumer, ...runtime } }))
  npm('ci', '--strict-peer-deps', '--cache', join(dir, 'npm-cache'))
  npm('ls', '--all')
  console.log('Fresh offline npm ci passed with Vue', vueVersion, 'and Reka UI', runtime['node_modules/reka-ui'].version)
  const installed = join(dir, 'node_modules', meta.name)
  assert.equal(realpathSync(installed), installed)
  assert.equal(read(join(installed, 'LICENSE')), read(join(root, 'LICENSE')))
  const notice = read(join(installed, 'NOTICE.txt'))
  for (const credit of ['Jakub Antalik', 'Noman Ijaz', 'Tailwind Labs', 'Counter redistribution review:']) assert.ok(notice.includes(credit))
  assert.ok(notice.includes(read(join(root, 'scripts/reka-bridge-notices.txt'))))
  const manifest = json(join(installed, 'package.json'))
  assert.equal(manifest.name, meta.name)
  assert.deepEqual(manifest, meta, 'The packed manifest must match the source')
  if (github) {
    assert.equal(notice, privateNotice())
    assert.ok(notice.includes('see ' + upstreamLicenseName))
    assert.deepEqual(readFileSync(join(installed, upstreamLicenseName)), upstreamLicense())
    for (const path of paths) {
      assert.doesNotMatch(read(join(installed, path)), optionalUpstreamLink, 'Unexpected optional upstream project link in ' + path)
    }
    assert.ok(read(join(installed, 'README.md')).includes("'@beiyuan324/vitril/vite'"))
    for (const path of paths.filter(p => p.startsWith('dist/'))) {
      assert.deepEqual(readFileSync(join(installed, path)), readFileSync(join(pkg, path)), path)
    }
  } else {
    packagePolicy({
      root: json(join(root, 'package.json')), manifest, credits: notice, readme: read(join(installed, 'README.md')),
    }, true)
  }
  assert.deepEqual(manifest.files, ['dist', 'LICENSE', 'NOTICE.txt', ...(github ? [upstreamLicenseName] : [])])
  assert.deepEqual(manifest.sideEffects, ['**/*.css'])
  assert.deepEqual(Object.keys(manifest.exports).sort(), ['.', './package.json', './style.css', './vite'])
  assert.deepEqual(manifest.peerDependencies, { vue: '^' + vueVersion, vite: '^5.4.21 || ^7.3.8' })
  assert.deepEqual(manifest.peerDependenciesMeta, { vite: { optional: true } })
  assert.ok(!existsSync(join(dir, 'node_modules/vite')), 'Consumers should not have to install Vite')
  assert.equal(read(join(installed, 'dist/vite.js')), publicLayers)
  assert.equal(read(join(installed, 'dist/vite.d.ts')), read(join(root, 'scripts/vitril-layers.d.mts')))
  assert.deepEqual(manifest.dependencies, { 'reka-ui': runtime['node_modules/reka-ui'].version })
  assert.ok(!manifest.scripts, 'Local installs must not run lifecycle scripts')
  for (const path of paths.filter(p => p.startsWith('dist/'))) {
    assert.doesNotMatch(read(join(installed, path)), /t-reel-(?:col|digit|sizer)|spinning-counter|transitions\.dev/i, path)
  }
  assert.match(read(join(installed, 'dist/GlassCounter.js')), /data-vitril-counter/)
  assert.ok(!existsSync(join(installed, 'node_modules/vue')))
  assert.ok(!existsSync(join(dir, 'node_modules/vue-router')))
  for (const file of readdirSync(join(pkg, 'test'))) {
    const fixture = read(join(pkg, 'test', file))
    writeFileSync(join(dir, file), fixture.replace(/'vitril(?=['/])/g, "'" + meta.name))
  }
  writeFileSync(join(dir, 'index.html'), '<!doctype html><html lang="en"><div id="app"></div><script type="module" src="/main.ts"></script></html>')
  const expected = exportsOf(join(root, 'src/components/liquid-glass/index.ts'))
  assert.deepEqual(exportsOf(join(installed, manifest.types)), expected)
  assert.deepEqual(JSON.parse(run(process.execPath, ['server.mjs'])), expected.runtime)
  console.log(expected.runtime.length, 'runtime exports and', expected.types.length, 'types; Node ESM and SSR passed')

  const conf = { strict: true, noEmit: true, skipLibCheck: false, noUncheckedSideEffectImports: true, target: 'ES2022', types: [] }
  writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({
    compilerOptions: { ...conf, module: 'ESNext', moduleResolution: 'Bundler' }, include: ['*.ts', '*.vue'],
  }))
  run(process.execPath, [join(root, 'node_modules/vue-tsc/bin/vue-tsc.js'), '-p', 'tsconfig.json'], 'inherit')
  run(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '--module', 'NodeNext', '--target', 'ES2022',
    '--strict', '--noEmit', '--noUncheckedSideEffectImports', 'types.ts'], 'inherit')
  console.log('Strict Vue SFC, Bundler and NodeNext checks passed')

  const fromApp = createRequire(join(dir, 'package.json'))
  const config = { root: dir, configFile: false, publicDir: false, envFile: false, logLevel: 'warn' }
  const result = await build({ ...config, plugins: [vue({ compiler: fromApp('vue/compiler-sfc') })] })
  const modules = result.output.flatMap(out => Object.keys(out.modules ?? {}))
  assert.ok(modules.some(id => id.startsWith(installed)))
  assert.ok(modules.every(id => !id.startsWith(root)))
  assert.equal(modules.filter(id => id.endsWith('/reka-bridge.js')).length, 1)
  assert.ok(!modules.some(id => id.includes('/node_modules/reka-ui/')), 'Unpatched Reka UI in runtime')
  assert.ok(!modules.some(id => id.includes('/glass-sweep.js')), 'Unused sweep must be tree-shaken')
  assert.ok(result.output.some(asset => asset.fileName.endsWith('.css')))
  console.log('Production Vue build passed without consumer Tailwind or JSX')

  // Measure only what this library adds to a Vue app that needs one button.
  const only = join(dir, 'button.ts')
  writeFileSync(only, "import { GlassButton } from '" + meta.name + "'; console.log(GlassButton)")
  const single = await build({ ...config, build: {
    write: false, minify: 'esbuild', rollupOptions: { input: only, external: ['vue'] },
  } })
  const [entry] = single.output
  const used = Object.keys(entry.modules)
  assert.ok(used.some(id => id.endsWith('/GlassButton.vue.js')))
  assert.ok(!used.some(id => /\/(?:reka-ui\/|reka-bridge|GlassMenu|GlassSelect|GlassCounter|glass-sweep)/.test(id)))
  console.log('Button only:', gzipSync(entry.code).length, 'bytes gzip JS excluding Vue;',
    gzipSync(read(join(installed, 'dist/style.css'))).length, 'bytes gzip shared CSS')

  server = await preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? await bundled.executablePath(), args: bundled.args })
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', event => { if (event.type() === 'error') errors.push(event.text()) })
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    window.opticalCalls = 0
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind.includes('webgl')) window.opticalCalls++
      return original.call(this, kind, ...args)
    }
  })
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port)
  const button = page.getByRole('button', { name: 'Reset' })
  const volume = page.getByRole('slider', { name: 'Volume' })
  const style = (el, names) => el.evaluate((node, props) => props.map(p => getComputedStyle(node)[p]), names)
  assert.deepEqual(await style(page.locator('#unrelated'), ['display', 'position']), ['block', 'static'])
  assert.deepEqual(await style(button, ['display', 'height', 'paddingLeft', 'backdropFilter']), ['inline-flex', '40px', '20px', 'none'])
  // A second glass implementation may be mounted even inside a Vitril slot.
  // Both the packaged stylesheet and the on-mount injected styles persist.
  const legacy = page.locator('#legacy-host')
  assert.ok(await legacy.evaluate(node => !node.hasAttribute('data-lg-ui') && !node.hasAttribute('data-vitril-glass-owned')))
  assert.deepEqual(await style(legacy, ['position', 'isolation', 'backdropFilter']), ['static', 'auto', 'blur(11px)'])
  assert.deepEqual(await style(page.locator('#legacy-popup'), ['isolation', 'backgroundColor']), ['auto', 'rgb(255, 0, 0)'])
  assert.deepEqual(await style(page.locator('#legacy-row'), ['opacity', 'translate']), ['1', 'none'])
  const raw = page.locator('#raw-host')
  assert.ok(await raw.evaluate(node => node.hasAttribute('data-vitril-glass-owned')))
  assert.deepEqual(await style(raw, ['position', 'isolation', 'backdropFilter']), ['relative', 'isolate', 'none'])
  await page.locator('html').evaluate(node => node.dataset.glassProfile = 'optical')
  assert.deepEqual(await style(raw, ['backdropFilter']), ['blur(7px)'])
  assert.deepEqual(await style(legacy, ['backdropFilter']), ['blur(11px)'])
  await page.locator('html').evaluate(node => node.dataset.glassProfile = 'performance')
  assert.deepEqual(await style(volume, ['position', 'touchAction']), ['relative', 'pan-y'])
  // Flex items blockify inline-flex; the group itself remains inline-flex.
  assert.deepEqual(await style(page.getByRole('toolbar'), ['display']), ['inline-flex'])
  assert.deepEqual(await style(page.getByRole('button', { name: 'Test item' }), ['display', 'height']), ['flex', '32px'])
  await volume.press('ArrowRight')
  assert.equal(await page.locator('output').innerText(), '41')
  assert.equal(await page.locator('[data-vitril-counter]').innerText(), '41')
  await button.click()
  assert.equal(await page.locator('output').innerText(), '40')
  // The packaged SFC must still forward attributes when template comments are retained.
  assert.ok(await page.getByRole('searchbox', { name: 'Locked filter' }).evaluate(input => input.readOnly))
  const trigger = page.getByRole('button', { name: 'Details' })
  await trigger.click()
  const panel = page.locator('[data-glass-popup][data-lg-ui]')
  await panel.getByText('Volume: 40').waitFor()
  assert.deepEqual(await style(panel, ['display', 'width', 'paddingLeft', 'backdropFilter']), ['flex', '288px', '16px', 'none'])
  assert.ok(await panel.evaluate(node => !node.closest('#app')), 'Popup should be portalled')
  await page.keyboard.press('Escape')
  await panel.waitFor({ state: 'detached' })
  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('menuitem', { name: 'Mute' }).click()
  await panel.waitFor({ state: 'detached' })
  assert.deepEqual(await style(legacy, ['backdropFilter']), ['blur(11px)'])
  assert.equal(await page.locator('output').innerText(), '0')
  await page.locator('html').evaluate(node => node.dataset.theme = 'dark')
  assert.deepEqual(await style(button, ['color']), ['rgb(255, 255, 255)'])
  await page.getByRole('button', { name: 'Dialog' }).click()
  const dialog = page.getByRole('dialog')
  assert.deepEqual(await style(dialog, ['position', 'boxSizing']), ['fixed', 'border-box'])
  await page.getByRole('combobox').click()
  await page.getByRole('option', { name: 'Manual' }).click()
  await page.getByRole('combobox').getByText('Manual').waitFor()
  await page.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  assert.equal(await page.evaluate(() => window.opticalCalls), 0)
  assert.deepEqual(errors, [])
  console.log('Style isolation, controls, dark mode, portals, nested select and WebGL-free default passed')
  await verifyPopupCollection(browser, page.url())
  console.log('PASS: offline-installed npm consumer released all 8 closed panels')
  await verifyMixedLayers({ browser, dir, config, packageName: meta.name, vuePlugin: vue({ compiler: fromApp('vue/compiler-sfc') }) })
  if (process.argv.includes('--save-tarball')) {
    // Retain the exact bytes installed by npm ci, never a second build or repack.
    const bytes = readFileSync(join(dir, tar.filename))
    assert.equal('sha512-' + createHash('sha512').update(bytes).digest('base64'), tar.integrity)
    writeFileSync(join(root, 'packages', tar.filename), bytes)
    const digest = createHash('sha256').update(bytes).digest('hex')
    console.log('Verified tarball:', tar.filename, 'SHA-256:', digest)
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'tested_sha256=' + digest + '\n')
  }
} finally {
  await browser?.close()
  await new Promise(resolve => server ? server.httpServer.close(resolve) : resolve())
  rmSync(dir, { recursive: true, force: true })
}
