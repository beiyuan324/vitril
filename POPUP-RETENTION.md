# Popup lifetime and Reka UI

Vitril applies the membership change from [Reka UI #3466](https://github.com/unovue/reka-ui/pull/3466)
to the **verified 2.12.0 ESM input**, not to an installed package on disk.
The upstream fix is not in the stock 2.12.0 package. The earlier private
experiment documented in the history of this file was diagnostic only.
A green functional CI run at `51b8ffd` did not check panel collection.

## Why it matters

The stack of active layers and the set of layers blocking outside pointer
events live longer than a single dialog. A reactive `.has(layer)` read keys a
Vue dependency map by the DOM element. Removing the element from the set
alone did not release those keys. The new code takes an array snapshot of the
blocking set, then calls `.includes(layer)` on the snapshot. Iteration stays
reactive, preserving stack order, focus and pointer shielding without keeping
a dependency for every element. See [upstream issue #3465](https://github.com/unovue/reka-ui/issues/3465).

Downgrading to 2.11.0 is not equivalent: the 660×320 touch case placed the
dropdown roughly 251 px outside the viewport. Keeping inactive slots mounted
would also retain their state and would not solve route unmounts.

## Runtime and build boundaries

* `scripts/reka-layer.mjs` checks the exact Reka version and original file
  SHA-256 before applying a single lookup change. The site uses this plugin
  for dev, production and SSR so the first page need not load the entire
  overlay family. It does not patch the Vue renderer, globals or a lockfile.
* `scripts/reka-bridge.mjs` uses the same change to generate a standalone
  ESM module shared by the offline demo, npm package and source registry.
  Vue remains external. The bridge comes with notices for the code actually
  included. A clean checkout must generate the bridge before consuming source
  directly. Normal build entry points do so even with install scripts disabled.
  Do not delete the declarations or copy an individual overlay without its
  dependencies.
* Vitril-only consumers require no plugin. If a Vite app **also imports
  Reka UI controls directly** and needs a single modal stack, install the
  exact `reka-ui@2.12.0` at the app root and use the optional Vite integration.
  Without it, separately bundled stacks can both consume Escape and release
  the outer dialog's pointer shield. Use one Vitril installation or the
  standard source registry path; avoid custom aliases or duplicate copies.
  This is an ESM integration, not a patch for CJS, arbitrary bundlers, or
  unrelated apps.

### Mixing Vitril and raw Reka UI in Vite

For the npm package use the following in the app's Vite configuration,
keeping the app's existing plugins:

```ts
import { vitrilLayers } from 'vitril/vite'
// e.g. plugins: [vitrilLayers(), vue()]
```

For a **source registry** installation instead, keep the components under
`src/components/liquid-glass`. Copy `/r/vitril-layers.mjs` and
`/r/vitril-layers.d.mts` from the same trusted build beside the Vite
configuration. Replace only the import with:

```ts
import { vitrilLayers } from './vitril-layers.mjs'
```

Use one method, not both. In either case install `reka-ui@2.12.0` as an
exact, direct dependency in the Vite app. Mixed stacks outside this Vite
configuration are unsupported.

## Reproduce

```sh
npm ci --ignore-scripts
node scripts/reka-bridge.mjs --check
npm run build
node scripts/popup-retention-test.mjs
node scripts/popup-trusted-retention-test.mjs
npm run test:popups
npm run test:dialog

mkdir -p .visual
export LIQUID_OFFLINE_OUTPUT="$PWD/.visual/local.html"
npm run build:demo
node scripts/popup-retention-test.mjs --offline
node scripts/popup-trusted-retention-test.mjs --offline
```

The programmatic test samples eight opens each for DropdownMenu, Select,
Dialog and Popover. The trusted-input test taps the actual Dialog and Popover
controls 24 times each and exercises eight keyboard cycles per component,
then returns twice to the demo without reloading (two more opens per visit
and input type). The standalone file has no route exit. Both tests keep weak
references only, wait for dismissal and focus handoff, then force a Chromium
collection. An element handle retained by test code could invalidate this
measurement. Keyboard-only tests miss the nonmodal Popover touch path.

### Recorded production-build comparison

Chromium 158, 393×852, DPR 2, touch emulation and reduced motion. Counts are
sampled panels still reachable after close / after the last SPA exit. The
baseline and fixed builds used the same locked Vue and Reka versions.

| Case | Baseline `51b8ffd` | With the verified fix |
| --- | --- | --- |
| Dialog, touch | 24/24 · 28/28 | 0/24 · 0/28 |
| Dialog, keyboard | 8/8 · 12/12 | 0/8 · 0/12 |
| Popover, touch | 24/24 · 28/28 | 0/24 · 0/28 |
| Popover, keyboard | 0/8 · 0/12 | 0/8 · 0/12 |

The offline comparison gave the same first-close counts. The fixed Web and
offline programmatic checks also released all 32 sampled panels in each run.
These are bounded lifetime observations, not heap-size measurements, claims
of zero retained objects elsewhere, frame-rate results or physical-device tests.

## Removing the workaround

When a compatible upstream release includes the change, test it with the
same controls before replacing this bridge. Recheck the cold npm consumer,
source registry, the nested raw Reka/Vitril case, the entire Web and offline
suite, and short-screen collision handling. Update the exact lock, attribution
and declarations together. Do not bypass the source or generated-file hashes
to make an unreviewed dependency update pass.
