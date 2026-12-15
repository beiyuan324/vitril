# Vitril

[简体中文](README.md) · **English** · [日本語](README.ja.md)

Vitril is a Vue 3 component library that uses translucent CSS by default and optional WebGL2 effects for glass refraction.

[Try the demo](#try-the-demo) · [Use the components](#use-the-components) · [Component map](DEMO-COVERAGE.md) · [Development](#development)

## Try the demo

From the repository root, use Node.js 24 and npm:

```sh
npm ci
npm run dev
```

Open the URL Vite prints and append `/demo`. Try dragging the confirmation slider halfway, opening a select inside a dialog, or switching from 8 to 30 cards while the background moves.

- **Component examples:** visit `/docs` in English or `/tr/docs` in Turkish.
- **Offline demo:** run `npm run build:demo` and open `../Vitril-Demo.html` in a browser. No server is required.

## Use the components

The `vitril` npm package is still in development and has not been published. Use the [Vue source](src/components/liquid-glass/) directly or start the local registry:

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

Open `/demo` on the preview server to try the production build, or browse the registry at `/r/index.json`.

In a Vue 3 project with Tailwind CSS 4 and the [Vue JSX plugin](vite.config.ts), give shadcn-vue the full URL of an entry on that server:

| Path | Contents |
| --- | --- |
| `/r/button.json` | A single button and its supporting files |
| `/r/liquid-glass.json` | The full library, including Reka UI as a dependency |

The registry keeps the original `liquid-glass` paths for compatibility. After adding the full library, try this in `src/App.vue`:

```vue
<script setup lang="ts">
import { ref } from 'vue'
import { RangeSlider, Switch } from './components/liquid-glass'

const muted = ref(false)
const volume = ref(40)
</script>

<template>
  <Switch v-model="muted" label="Mute" />
  <RangeSlider v-model="volume" label="Volume" :disabled="muted" />
</template>
```

See the [Vue exports](src/components/liquid-glass/index.ts) and [demo source](src/site/Demo.vue) for more examples. To enable refraction, call `setGlassRendering('optical')` before mounting the app.

## Development

| Command | What it checks |
| --- | --- |
| `npm run typecheck` | TypeScript and Vue templates |
| `npm run test:selfcheck` | Production build, interactions, offline fallback and simulated touch on Linux |
| `npm run test:demo:layout` | Light and dark layouts at four widths, after a build |

See [performance measurements](PERFORMANCE.md) and [Android testing](ANDROID-TEST.md) for separate browser and device checks. Emulation does not establish a frame rate on a physical phone.

Maintainers: see the [release guide (in Chinese)](RELEASING.md).

<details>
<summary>Forms, hydration and compatibility</summary>

- Native reset restores `GlassInput`. Reset `v-model` yourself for `GlassSelect`, `Checkbox` and `Switch`.
- `GlassActionButton` defaults to `type="button"`. For submit buttons, validate and guard against duplicate requests in the form's `@submit` handler. The action can run even when native validation blocks submission.
- If several Vue apps share one document, assign each a distinct `app.config.idPrefix`. Match the server and client prefixes for each app.
- The [58 prerendered routes](ACCEPTANCE.md) match the React project’s URL structure. Component APIs follow Vue conventions. The carousel is experimental.

</details>

## Credits and license

Vitril is based on [Liquid Glass UI by Bilal Abdullah Gürşen](https://github.com/bilalgursen/liquid-glass) at commit `ce60ac1`. See the [MIT license](LICENSE) and [font notices](THIRD_PARTY_NOTICES.txt).

[GlassCounter](src/components/liquid-glass/GlassCounter.ts) adapts an animation from [Transitions.dev](https://github.com/Jakubantalik/transitions.dev/blob/main/LICENSE). Permission to redistribute that code in a component library has not been verified.
