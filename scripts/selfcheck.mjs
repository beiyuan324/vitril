import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'

const npm = process.env.npm_execpath
if (!npm) throw Error('Run this check with npm run test:selfcheck.')
const steps = [
 ['typecheck'], ['build'], ['test:static'], ['test'],
 ['build:demo'], ['test:offline'], ['test:touch'], ['test:fallback'], ['test:carousel'],
 ['test:cloud:report'], ['test:android:gate'], ['test:android:dry'], ['test:android:runner','--','--browser'],
]
// Keep the recent lifecycle fixes in the same build-backed checks used by CI.
const regressions = [
 'scripts/docs-first-input-test.mjs',
 'scripts/docs-preview-failure-test.mjs',
 'scripts/demo-chapter-history-test.mjs',
 'scripts/demo-chapter-toast-test.mjs',
 'scripts/slide-hold-visibility-test.mjs',
 'scripts/search-editing-test.mjs',
 'scripts/header-drawer-lifecycle-test.mjs',
 'scripts/popup-trusted-retention-test.mjs',
 'scripts/popup-retention-test.mjs',
 'scripts/date-reel-fieldset-test.mjs',
 'scripts/select-form-owner-test.mjs',
 'scripts/carousel-focus-rotation-test.mjs',
 'scripts/menu-nested-keys-test.mjs',
 'scripts/range-compact-layout-test.mjs',
 'scripts/range-rail-outline-test.mjs',
 'scripts/input-native-validation-test.mjs',
 'scripts/input-error-neighbor-test.mjs',
 'scripts/accordion-opening-size-test.mjs',
 'scripts/counter-format-test.mjs',
 'scripts/counter-visibility-test.mjs',
 'scripts/tabs-overflow-test.mjs',
 'scripts/tabs-no-resize-observer-test.mjs',
 'scripts/toast-timers-test.mjs',
 'scripts/checkbox-named-reset-test.mjs',
 'scripts/engine-empty-wake-test.mjs',
 'scripts/slide-geometry-change-test.mjs',
]
const output = resolve('.visual/selfcheck/offline.html')
mkdirSync(resolve('.visual/selfcheck'), {recursive:true})
const env = {...process.env, LIQUID_OFFLINE_OUTPUT:output}
function check(label, args) {
 console.log('\n== ' + label + ' ==')
 const child = spawnSync(process.execPath, args, {stdio:'inherit', env})
 if (child.error) throw child.error
 if (child.status !== 0) process.exit(child.status || 1)
}
for (const args of steps) check('npm run ' + args.join(' '), [npm, 'run', ...args])
for (const file of regressions) check('node ' + file, [file])
// 51b8ffd passed its functional CI but leaked on touch. The standalone
// bundle is a separate build, so it must pass both collection checks too.
check('node scripts/popup-retention-test.mjs --offline', ['scripts/popup-retention-test.mjs', '--offline'])
check('node scripts/popup-trusted-retention-test.mjs --offline', ['scripts/popup-trusted-retention-test.mjs', '--offline'])
console.log('\nPASS: code, production routes, core interactions, offline fallback, and simulated touch.')
console.log('Software performance, exact React parity, and physical Android are separate checks.')
