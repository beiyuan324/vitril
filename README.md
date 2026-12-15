# Vitril

Vitril is a Vue 3 component library based on [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) at commit `ce60ac1`, with the original MIT license and source attribution. The original React checkout was left intact. There is no React runtime in the Vue application.

## Run locally

Requires Node 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

Open the address printed by Vite, then `/demo` for the interactive showroom. `/docs` has the Vue examples and the upstream documentation structure. Component exports live in `src/components/liquid-glass/index.ts`.

```sh
npm run typecheck
npm run build
npm run smoke
npm run test:demo
npm run build:demo
npm run perf
```

`build:demo` writes a self-contained `Vitril-Demo.html` file next to the project. Open it in a browser; it needs no server or package installation. The production web build is in `dist/`; deploy behind an SPA fallback for deep links. All 58 English and Turkish production routes have prerendered HTML, including documentation, changelog, sponsors and 404.

## What it includes

- Vue-native Button, Action Button, Tabs, Badge, Slide to Confirm, Card, Button Group, Slider, Switch, Checkbox, Select, Dropdown Menu, Popover, Menu, Search, Input, Dialog, Accordion, Toaster, Date Reel, and page Sweep.
- Carousel, which the upstream project parks from its main public catalog, plus the reusable layer, lens, counter, and popup primitives.
- A dedicated showroom containing all named component families, combined forms, async success, validation, layered focus, popup nesting, an animated backdrop, nested scrolling, 8/30 card density, light/dark and reduced-motion paths.
- Upstream WebGL shaders, page snapshots, core physics, and sweep source; known software rasterizers keep the optical path but cap backing resolution. Vue owns UI state and lifecycle; high-frequency drawing and springs do not trigger Vue component rerenders.

## Compatibility limits

This is a usable first Vue port, not a claim of 1:1 React API, pixel, or timing parity. The accordion uses the upstream pill and tile geometry and the search preserves original ranking, async results, completion and spring behavior. The public API still follows Vue conventions; date/time availability schemes, advanced toast presentation, and the experimental carousel and lab controls still have compatibility differences. The lab routes share a Vue tuning surface instead of porting every private lab control verbatim. The local build produces a Vue source registry under `/r/`; it does not publish to the upstream React registry. The documentation retains some upstream descriptions and marks the Vue code examples separately; use the Vue components and TypeScript declarations as the API source of truth.

When several Vue apps share a document, set a different `app.config.idPrefix` for each app before rendering or mounting it (for example, `'billing'` and `'profile'`). Use the same prefix for a given app on the server and client so labels and ARIA references remain stable through hydration.

A native form reset restores `GlassInput` from the browser's default value. For custom controls such as `GlassSelect`, `Checkbox` and `Switch`, `name` contributes to `FormData`; restore their `v-model` values in your form's `@reset` handler.

`GlassActionButton` defaults to `type="button"`. With `type="submit"`, `onAction` can run even if native validation blocks submission. Pending and success states do not prevent another native submit. Validate and prevent duplicate requests in the form’s `@submit` handler.

See `PERFORMANCE.md` and `perf-report.json` for the test setup and results. The default performance profile uses translucent CSS and does not initialize WebGL. Desktop and mobile-emulated measurements are not physical-device results; no universal frame rate is implied.

For an Android phone connected over USB, see [Android real-device testing](ANDROID-TEST.md). The hardware gate is separate from the desktop and emulation checks and validates the exact production output that was tested.

Without an attached phone, run `npm run test:selfcheck` in the Linux test environment. It builds from source and verifies the production routes, component interaction, offline fallback and simulated touch. It generates its offline test page under the ignored `.visual/selfcheck/` directory, and does not replace the normal offline demo. Run `npm run perf:demo` and `npm run check:readiness` separately for the cloud stress report. The 55–60 fps comparison is diagnostic, not a prerequisite for the [ten-hour review or release](ACCEPTANCE.md).

If the pinned React reference was also built, `npm run test:routes:reference` verifies they generate the same prerendered URLs. URL equivalence is separate from visual or behavioral parity.

### Vue source registry

After `npm run build`, run `npm run preview -- --host 127.0.0.1`. In a Vue 3 app with Tailwind CSS 4, a `src/` layout, and the Vue JSX plugin configured, point shadcn-vue at `http://127.0.0.1:4173/r/liquid-glass.json` (whole library) or a specific component entry. These files are generated locally and are not linked to a public deployment.
