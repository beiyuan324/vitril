# Vitril

This Vue 3 library is a local development build. Install the tarball built
by this repository, not a registry lookup. The intended npm name is `vitril`;
the package stays private to prevent accidental publication.

```sh
npm install /path/to/vitril-0.0.0-dev.0.tgz
```

Vue is a peer, not a second bundled runtime. The tested combination is Vue
3.5.47 and Reka UI 2.12.0. Import the stylesheet once from your app's client
entry. Tailwind, JSX tooling, site fonts and Vue Router are not required.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassButton, GlassPopover, RangeSlider } from 'vitril'
import 'vitril/style.css'

const level = ref(40)
</script>

<template>
  <GlassButton @click="level = 40">Reset</GlassButton>
  <RangeSlider v-model="level" label="Volume" />
  <GlassPopover label="Details">
    Volume: {{ level }}
    <template #close>Close</template>
  </GlassPopover>
</template>
```

The ESM entry re-exports the component library, including its experimental
carousel. The default performance profile does not require WebGL. Use
`data-theme="dark"` on the document root to cover teleported panels too.
Server code can import components without importing CSS. Components that
mount runtime styles assume an app policy that allows those style tags.

For workbench data entry, `GlassFileUpload` emits `@select` with
`{ accepted, rejected }` from the local file chooser or optional `drop`
target. Use `accept`, `multiple`, `maxBytes` and `maxFiles` for client-side
feedback. This picker does not read, upload or add files to a form; MIME
and extension filters are hints, not validation of file contents. Handle
confirmation, parsing and transfer explicitly in the consuming app.

`GlassTable` uses native caption and header semantics. Supply a `caption`,
`rows`, `columns` (unique `key` and `label` per column) and a stable
`row-key` callback. A column can set `rowHeader`, `align` and a `value`
reader, or use a `cell-<key>` slot with `row` and `column`. Use
`density="compact"` for dense layouts and `empty-text` or the `empty`
slot for empty states. Supply pagination or a bounded set of rows in the
app; the table does not virtualize, sort or apply per-cell optical effects.

GlassPasswordInput does not render its value into server HTML. That does
not protect state serialized by the surrounding app. Do not prefill
previous passwords or 2FA secrets from page state; choose native
`autocomplete` appropriate to the current form.

Vitril includes a shared, patched subset of Reka UI 2.12.0 for overlay
cleanup. It does not modify the Reka UI installation in your project.
Use one Vitril runtime throughout each overlay stack. The component and
style imports work on Vite 5.4.21 or later within Vite 5, as well as Vite 7
from 7.3.8. The optional `vitril/vite` adapter below is tested on Vite 7 only.
If your Vite 7 app
also uses raw Reka overlays, install `reka-ui@2.12.0` directly and opt in
to a shared layer stack in your ESM Vite configuration:

```ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { vitrilLayers } from 'vitril/vite'

export default defineConfig({ plugins: [vitrilLayers(), vue()] })
```

This checks the installed Reka version and patches the Vite module graph,
not files on disk. Without the adapter, raw Reka and Vitril do not share a
focus stack. Escape may close both overlays. Do not mix them on other
bundlers, or load a separate registry copy alongside the package.

### Workbench theme and rendering

The same `style.css` import supplies opt-in CSS variables. Put
`data-vitril-theme` next to your existing `data-theme` on `<html>` so
dialogs and menus teleported to `<body>` inherit the same values.

```html
<html data-vitril-theme data-theme="dark" data-vitril-density="compact">
```

Light is the default; `data-theme="light"` explicitly selects it. Omit
`data-vitril-density` for default density. Either
`data-vitril-density="compact"` or `data-vitril-density="default"`
can override density for a DOM subtree. A panel teleported outside that
subtree inherits its destination's density and palette instead.

GlassButton and the GlassSelect trigger inherit spacing from the nearest
density scope when no explicit density is set. An explicit `density`
takes precedence, and GlassButton's explicit `size` takes precedence over
both. The Select's portalled option rows retain their normal size unless
you set the Select's own `density`; use that prop to compact the trigger
and the option rows together. Labels and text size remain unchanged under
inherited spacing.

- `--vitril-surface`, `--vitril-text`, `--vitril-text-muted`,
  `--vitril-border` and `--vitril-focus` style workbench surfaces.
- `--vitril-primary` and `--vitril-danger` are action backgrounds for
  white text, with matching `-hover` variants.
  `--vitril-success` and `--vitril-warning` are status text colors.
- `--vitril-control-min-height` (40px/32px at the default font size),
  `--vitril-control-padding-inline`, `--vitril-control-gap` and
  `--vitril-control-font-size` cover default and compact density.
- `--vitril-motion-fast` and `--vitril-motion-normal` provide CSS motion
  durations with a reduced-motion fallback.

Example for a workbench-owned control, keeping usable fallbacks:

```css
.workbench-action {
  min-block-size: var(--vitril-control-min-height, 2.5rem);
  padding-inline: var(--vitril-control-padding-inline, 1rem);
  color: white;
  background: var(--vitril-primary, #1b5bcc);
}
.workbench-action:hover {
  background: var(--vitril-primary-hover, #164ba8);
}
```

To apply typography or elevation to your own markup under the opt-in,
use these role attributes. You can override their variables in your CSS.

| Role attribute | Values | Variables |
| --- | --- | --- |
| `data-vitril-text-role` | `caption`, `body`, `title` | `--vitril-font-sans`, `--vitril-text-size-*`, `--vitril-text-leading-*`, `--vitril-text-weight-normal`, `--vitril-text-weight-strong` |
| `data-vitril-radius-role` | `control`, `panel` | `--vitril-radius-control`, `--vitril-radius-panel` |
| `data-vitril-elevation` | `floating`, `dialog` | `--vitril-shadow-floating`, `--vitril-shadow-dialog` |

Dialog uses title/body typography and dialog elevation; Tooltip uses caption
typography, control radius and floating elevation. `--vitril-font-mono` is
available for application-owned code values. Unmarked content keeps its own
styles. Existing pill shapes and optical surface geometry are unchanged.

For application-owned layers in a shared stacking context, the suggested
`--vitril-z-*` values are backdrop 40, panel 50, tooltip 52, submenu 60 and
toast 80. Tooltip already reads `--vitril-z-tooltip`; existing Dialog,
Select, Menu, Popover, Combobox and Toast keep their current layer values
and portal targets. These numbers do not set focus, dismissal or keyboard
priority, or reorder layers in different stacking contexts.

For dense workbenches, retain the default `setGlassRendering('performance')`.
If evaluating `setGlassRendering('optical')`, call it before mounting and
measure the target pages/devices; the theme does not activate or configure
WebGL, tint or refraction. CSS motion tokens honor
`prefers-reduced-motion`; existing component-specific reduced-motion rules
still apply. Theme attributes do not set a component's `density` prop.
Keep readable text and focus contrast when overriding colors.

See LICENSE and NOTICE.txt for upstream and third-party credits. Do not
distribute this development build until the counter licensing review is resolved.
