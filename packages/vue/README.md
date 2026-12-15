# Liquid Glass UI for Vue (local development)

Use the tarball built by this repository, not a registry lookup.
`@liquid-glass-local/vue` and its version identify local development builds
only. The package is private to prevent accidental publication.

```sh
npm install /path/to/liquid-glass-local-vue-0.0.0-dev.0.tgz
```

Vue is a peer, not a second bundled runtime. The tested combination is Vue
3.5.47 and Reka UI 2.12.0. Import the stylesheet once from your app's client
entry. Tailwind, JSX tooling, site fonts and Vue Router are not required.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { GlassButton, GlassPopover, RangeSlider } from '@liquid-glass-local/vue'
import '@liquid-glass-local/vue/style.css'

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

See LICENSE and NOTICE.txt for upstream and third-party credits. Do not
distribute this development build until the counter licensing review is resolved.
