# Vitril

[简体中文](README.md) · English · [日本語](README.ja.md) · [Live showcase](https://beiyuan324.github.io/vitril-showcase/) · **Local docs:** `/docs` · **AI:** `/llms.txt`

Vitril brings liquid glass to Vue 3. Switch tabs and the highlight follows your selection. Let go halfway through a slide to confirm and the thumb springs back. CSS draws the glass by default, with optional WebGL refraction. MIT licensed.

## Install

Start the [local preview](#develop) in the Vitril repository. In a project configured for shadcn-vue, run:

```sh
npx shadcn-vue@latest add http://127.0.0.1:4173/r/liquid-glass.json
```

To copy the source by hand, install the dependencies in the Vitril repository, run `npm run bridge`, then copy the entire [`src/components/liquid-glass/`](src/components/liquid-glass/) directory to the same path in your project. You'll need Vue 3.5, Tailwind CSS v4, Vue JSX support and `reka-ui@2.12.0`. The example maps `@/` to `src/`.

```vue
<script setup lang="ts">
import { GlassButton } from '@/components/liquid-glass'
</script>

<template>
  <GlassButton>Create</GlassButton>
  <GlassButton material="tinted" class="bg-indigo-600 text-white">Save</GlassButton>
  <GlassButton as-child><a href="/docs">View docs</a></GlassButton>
</template>
```

## The set

Pick a component by what you want the user to do.

| Action | Component | How it works |
| --- | --- | --- |
| Press | `GlassButton` | Choose clear or tinted glass. Use `as-child` to style an existing link as a button. |
| Merge | `GlassActionButton` | The arrow joins the button during an async action. The label can move from “Saving” to “Saved”. |
| Switch | `GlassTabs` | Drag or use the arrow keys to move the highlight between options. |
| Flow | `GlassBadge` | Mark a status like “New” with a short label. In optical mode the text can scroll in a loop. |
| Drag | `GlassSlideToConfirm` | Slide all the way to commit, or release early to cancel. Holding Space or Enter also confirms. |
| Frame | `GlassCard` | Set content against frosted glass and adjust the tint and blur. |
| Group | `GlassButtonGroup` | Arrange actions in a horizontal or vertical toolbar. Move between buttons with the arrow keys. |
| Open | `GlassDropdownMenu` | Give one button a list of actions such as Rename, Move and Archive. |
| Reveal | `GlassPopover` | Show details or a few settings next to the trigger. |
| Nest | `GlassMenu` | Organize commands into submenus with radio groups, checkboxes and shortcut hints. |
| Prompt | `GlassDialog` | Open a form over the page or use `alert` to ask for confirmation. |
| Expand | `GlassAccordion` | Press a heading to reveal its content. Keep one section open or allow several. |
| Notify | `GlassToaster` | Call `toast()` to send notifications. Expand the stack or swipe individual messages away. |
| Spin | `GlassDateReel` | Turn wheels to set the date and time. Choose the minute interval and a 12- or 24-hour clock. |
| Turn | `sweepPage` | Sweep a band of color across a page change. This function takes an origin and four colors. |
| Adjust | `RangeSlider` | Drag or use the arrow keys to set a value within bounds and steps you define. |
| Toggle | `Switch` | Turn a setting on or off as soon as the user presses the switch. |
| Check | `Checkbox` | Select an independent option. Set `name` to include the checked value in a form submission. |
| Find | `GlassSearch` | Search all sources at once or narrow the query to one. Results can arrive asynchronously. |
| Type | `GlassInput` | Enter text, clear it in one click and see validation errors beside the field. |
| Choose | `GlassSelect` | Pick one item from a list. Read or update the selection with `v-model`. |

The local docs let you try the components, inspect the Vue examples and find installation commands.

## AI assistants

Give your assistant `dist/llms.txt` from the build. It indexes the Markdown docs for each component. Ask the assistant to use the component source directly and replace the sample text, data and links with your own.

## Develop

Use Node.js 24 in the Vitril repository root:

```sh
npm ci
npm run dev -- --open /docs  # Open the docs in Vite. Stop with Ctrl+C.
npm run build                # Prerender English and Turkish pages and generate the registry, Markdown and llms.txt.
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

## License

[MIT](LICENSE)
