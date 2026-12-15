# Detached popup diagnostic

**Open dependency issue, not a shipped fix.** On the review build `a64d7c0`
(Vue 3.5.47, Reka UI 2.12.0), repeated modal interactions leave detached
panel elements reachable. This is separate from frame pacing and from the
regular functional self-check. Do not report the isolated candidate as the
application result.

## Reproduce

```sh
npm run build
node scripts/popup-retention-test.mjs
# Optional, for an independently generated local standalone demo:
export LIQUID_OFFLINE_OUTPUT="$PWD/.visual/local.html"
mkdir -p .visual
npm run build:demo
node scripts/popup-retention-test.mjs --offline
```

This standalone diagnostic exits nonzero on retention or a broken interaction.
It prints a build digest and raw Chromium DOM/listener counters. A fresh
393×852 DPR 2 context per case opens/closes the production component 8 times
using programmatic clicks and key events. It requires focus inside on open,
an interactive panel, modal body pointer protection (except for nonmodal
Popover), and release plus trigger focus on Escape. The page stores only
weak references to sampled panels; no locator or element handle is held.
After settling and forcing Chromium garbage collection, the script checks
the samples again after SPA navigation to Sponsors. The offline document
has no route transition. This is not a real-device test, a measure of live
event dispatches, or a promise that unobserved objects have been reclaimed.

## Controlled comparison

Chromium 158.0.8127.0, production build, reduced motion. The numbers below
are surviving sampled panels after close and after route exit, out of 8 each.
Node/listener changes are after close relative to the same page's baseline.

| Component | Original close / exit | Original node / listener change | Isolated close / exit |
| --- | --- | --- | --- |
| Popover (nonmodal control) | 0 / 0 | +3 / 0 | 0 / 0 |
| DropdownMenu | 8 / 8 | +1288 / +448 | 0 / 0 |
| Select | 8 / 8 | +488 / +336 | 0 / 0 |
| Dialog | 8 / 8 | +472 / +112 | 0 / 0 |

The original dist digest was
`2380c1dd5e0a552f85661bfa15c5c83b55b2d465d4f7cfc40639985e93693789`.
An isolated copy of the locked package used the change from
[Reka PR 3466](https://github.com/unovue/reka-ui/pull/3466/files): take an
array snapshot of the blocking set and use membership in that array, not
reactive per-element `.has()` reads. This retains reactive iteration and
layer ordering without keying a long-lived dependency map by each DOM
element. Heap paths and the independent [upstream report](https://github.com/unovue/reka-ui/issues/3465)
agree. The comparison used a local build alias, not a production transform
or an edit to installed modules. Both ESM and CJS variants imported; browser
behavior was measured on ESM only. Its dist digest was
`4c65f9b8f2c0d21657c132bc1a4b9de547fab273e07acbe2560e5ef7f7c2fabc`.
All four offline candidate cases also released 8/8 panels after close.

The unchanged popup and dialog checks passed on the baseline and on a
rerun of the isolated candidate. One initial candidate run timed out at
the existing one-second deadline waiting for the More menu to detach
after Escape. A follow-up original → candidate → candidate → original
comparison on the same grouped trigger observed 8/8 selection returns
and 40/40 Escape returns **per build**, with the same deadlines. This
did not reproduce that timeout or establish its cause. The offline
candidate also passed the no-network / 30-card check.

## Release options

* Prefer the first verified compatible stable release containing the fix.
  On 2026-12-15 the [latest GitHub release](https://github.com/unovue/reka-ui/releases/latest)
  was still [2.12.0](https://github.com/unovue/reka-ui/releases/tag/v2.12.0);
  the v2 branch merge is not itself a release.
* A pin to [2.11.0](https://github.com/unovue/reka-ui/releases/tag/v2.11.0)
  predates this regression per upstream. The earlier source exposes our
  core open/modal and [force-mount props](https://github.com/unovue/reka-ui/blob/v2.11.0/packages/core/src/Menu/MenuContent.vue);
  the wrappers do not request the
  new DropdownMenu/Popover `unmountOnHide` option. But a rollback would
  remove fixes for nested focus return, touch dismissal, and scroll/pointer
  protection during exit. We did not install or validate that version.
* A tracked patch on **exactly** 2.12.0 could cover the app and offline
  build. Patch both module formats, reject version/file drift or a missing
  patch even when install scripts are disabled, and gate it on fresh builds,
  this diagnostic, touch, nested popup, dialog and keyboard tests. Do not
  rewrite minified bundles or turn off modal behavior.
* Nine generated registry entries declare `reka-ui` as a dependency, not a
  copy of the patched runtime. A local lockfile, install hook or build alias
  **does not** fix independently installed components. Verify a clean
  consumer before claiming full coverage. A version floor in the generated
  registry would require explicit review and testing in that environment.
