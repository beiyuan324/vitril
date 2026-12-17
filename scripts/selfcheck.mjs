import { spawnSync } from 'node:child_process'

const npm = process.env.npm_execpath
if (!npm) throw Error('Run this check with npm run test:selfcheck.')
const steps = [
 ['typecheck'], ['build'], ['test:static'], ['test'], ['test:carousel'],
]
// Keep the recent lifecycle fixes in the same build-backed checks used by CI.
const regressions = [
 'scripts/docs-first-input-test.mjs',
 'scripts/docs-preview-failure-test.mjs',
 'scripts/slide-hold-visibility-test.mjs',
 'scripts/search-editing-test.mjs',
 'scripts/header-drawer-lifecycle-test.mjs',
 'scripts/date-reel-fieldset-test.mjs',
 'scripts/select-form-owner-test.mjs',
 'scripts/menu-nested-keys-test.mjs',
 'scripts/range-compact-layout-test.mjs',
 'scripts/range-rail-outline-test.mjs',
 'scripts/input-native-validation-test.mjs',
 'scripts/input-error-neighbor-test.mjs',
 'scripts/accordion-opening-size-test.mjs',
 'scripts/counter-format-test.mjs',
 'scripts/tabs-overflow-test.mjs',
 'scripts/tabs-no-resize-observer-test.mjs',
 'scripts/tabs-optical-motion-test.mjs',
 'scripts/toast-timers-test.mjs',
 'scripts/checkbox-named-reset-test.mjs',
 'scripts/engine-empty-wake-test.mjs',
 'scripts/slide-geometry-change-test.mjs',
 'scripts/workbench-fields-test.mjs',
 'scripts/workbench-dialog-button-test.mjs',
 'scripts/workbench-choice-test.mjs',
 'scripts/workbench-feedback-test.mjs',
 'scripts/workbench-field-password-test.mjs',
 'scripts/workbench-number-test.mjs',
 'scripts/workbench-pagination-test.mjs',
 'scripts/workbench-tabs-test.mjs',
 'scripts/workbench-badge-card-test.mjs',
 'scripts/workbench-panels-test.mjs',
 'scripts/workbench-data-test.mjs',
 'scripts/workbench-combobox-test.mjs',
 'scripts/workbench-confirm-tooltip-test.mjs',
]
function check(label, args) {
 console.log('\n== ' + label + ' ==')
 const child = spawnSync(process.execPath, args, {stdio:'inherit'})
 if (child.error) throw child.error
 if (child.status !== 0) process.exit(child.status || 1)
}
for (const args of steps) check('npm run ' + args.join(' '), [npm, 'run', ...args])
for (const file of regressions) check('node ' + file, [file])
console.log('\nPASS: code, production routes, and core interactions.')
