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

Vitril includes a shared, patched subset of Reka UI 2.12.0 for overlay
cleanup. It does not modify the Reka UI installation in your project.
Use one Vitril runtime throughout each overlay stack. If your Vite 7 app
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

See LICENSE and NOTICE.txt for upstream and third-party credits. Do not
distribute this development build until the counter licensing review is resolved.
