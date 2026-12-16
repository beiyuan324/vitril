# Vitril

[简体中文](README.md) · **English** · [日本語](README.ja.md)

**Liquid glass components for Vue 3.** Bind a switch or slider with `v-model`, or nest a select inside a dialog. Vitril uses translucent CSS by default. Opt into WebGL2 for refraction.

[Component map](DEMO-COVERAGE.md) · [Demo source](src/site/Demo.vue) · [Use the source](#source) · [Button example](#button)

## Run the demo in two steps

With Node.js 24 and npm, run these commands from the repository root:

```sh
npm ci
npm run dev -- --open /demo
```

Your browser should open `/demo`. If it doesn't, append `/demo` to the local URL printed in the terminal.

**Try it:** Release the confirmation slider halfway and watch it spring back. Switch from 8 to 30 cards, turn on the animated background and scroll through the stack.

- **Component docs:** English at `/docs`, Turkish at `/tr/docs`.
- **Offline demo:** Run `npm run build:demo` and open `../Vitril-Demo.html` in a browser. No server needed.

<a name="source"></a>

## Use Vitril in your project

**`vitril` is not yet published on npm.** Use the [component source](src/components/liquid-glass/) directly or start the local source registry from the repository root:

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

Open `/demo` on the preview server to try the production build, or browse the registry at `/r/index.json`. Give shadcn-vue the full preview URL with one of these paths:

| What you need | Registry path | Project setup |
| --- | --- | --- |
| One button and its supporting files | `/r/button.json` | Vue 3.5, Tailwind CSS 4 |
| The full library | `/r/liquid-glass.json` | Also requires the [Vue JSX plugin](vite.config.ts). The entry declares Reka UI as a dependency. |

Before copying source, run `npm run bridge` and include the generated `reka-bridge.js` and its declaration. Registry entries include both when needed. Use one Vitril runtime for overlays. To mix them with raw Reka UI, configure the [shared Vite plugin](POPUP-RETENTION.md) first, or Escape may dismiss both layers.

<a name="button"></a>

## A button that counts

After adding the button source, paste this into your project's `src/App.vue`. Click the button or focus it and press Enter to increment the count.

```vue
<script setup lang="ts">
import { ref } from 'vue'
import GlassButton from './components/liquid-glass/GlassButton.vue'

const count = ref(0)
</script>

<template>
  <GlassButton @click="count++">Count: {{ count }}</GlassButton>
</template>
```

The full library's [Vue exports](src/components/liquid-glass/index.ts) include `setGlassRendering`. Call `setGlassRendering('optical')` before mounting the app to enable refraction.

## Development and testing

See [performance measurements](PERFORMANCE.md) and [Android testing](ANDROID-TEST.md) for separate browser and device checks. Emulation does not establish a frame rate on a physical phone.

Maintainers: see the [release guide (in Chinese)](RELEASING.md).

<details>
<summary>Forms, hydration and compatibility</summary>

- When `name` is set on `GlassSelect` or `Checkbox` inside a `<form>`, a native form reset requests a return to its initial value. `GlassSelect` uses `defaultValue` when the initial `v-model` is `undefined`. Canceling the `reset` event with `preventDefault()` prevents the update, and a parent that controls `v-model` can decline the update or supply a different value. Reset `Switch`'s `v-model` yourself. When submitting with `GlassActionButton`, validate and prevent duplicate requests in the form's `@submit` handler.
- Assign each Vue app on a page a distinct `app.config.idPrefix`. Keep it the same on the server and client for each app.
- The carousel is experimental. See [test coverage and limits](ACCEPTANCE.md).

</details>

---

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.txt)
