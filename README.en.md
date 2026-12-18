# Vitril

[简体中文](README.md) · English · [日本語](README.ja.md) · [Live showcase](https://beiyuan324.github.io/vitril-showcase/)

Vitril is a collection of liquid glass components for Vue 3. It uses CSS by default and supports optional WebGL refraction. When you switch tabs, the highlight moves to the selected tab. If you release the confirmation slider early, the thumb springs back.

## Installation

Your project needs Vue 3.5, Tailwind CSS v4, Vue JSX support and `reka-ui@2.12.0`. Use Node.js 24 to install dependencies in the root of the Vitril repository.

```sh
npm ci
```

### Install with shadcn-vue

[Build and start the local preview](#build-and-start-the-local-preview) from the root of the Vitril repository. Keep the preview running. In a second terminal, run the following command in your project with shadcn-vue configured.

```sh
npx shadcn-vue@latest add http://127.0.0.1:4173/r/liquid-glass.json
```

### Copy the components manually

Run `npm run bridge` in the root of the Vitril repository. Copy the entire [`src/components/liquid-glass/`](src/components/liquid-glass/) directory to the same path in your project.

## Usage example

This example maps `@/` to `src/`. Use `material="tinted"` for a tinted button or `as-child` to style a link as a button.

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

## Components and functions

### Buttons and navigation

| Component or function | Usage |
| --- | --- |
| `GlassButton` | Choose clear or tinted glass. Use `as-child` to style an existing link as a button. |
| `GlassActionButton` | The arrow merges into the button during an asynchronous action. The label can change from “Saving” to “Saved”. |
| `GlassButtonGroup` | Arrange actions in a horizontal or vertical toolbar. Move between buttons with the arrow keys. |
| `GlassSlideToConfirm` | Slide to the end to confirm. Release early and the thumb springs back. You can also hold Space or Enter to confirm. |
| `GlassTabs` | Drag or use the arrow keys to move the highlight between options. |
| `sweepPage` | Animate a page transition with a band of color. You can specify a starting point and four colors. |

### Forms and search

| Component | Usage |
| --- | --- |
| `GlassInput` | Enter text, clear it in one click and see validation errors beside the field. |
| `GlassSearch` | Search all sources at once or narrow the query to one. Results can arrive asynchronously. |
| `GlassSelect` | Pick one item from a list. Read or update the selection with `v-model`. |
| `Checkbox` | Select an independent option. Set `name` to include the checked value in a form submission. |
| `Switch` | Turn a setting on or off as soon as the user presses the switch. |
| `RangeSlider` | Drag the slider or use the arrow keys to adjust the value. Set the minimum, maximum and step size. |
| `GlassDateReel` | Turn wheels to set the date and time. Choose the minute interval and a 12- or 24-hour clock. |

### Menus, dialogs and notifications

| Component | Usage |
| --- | --- |
| `GlassDropdownMenu` | Give one button a list of actions such as Rename, Move and Archive. |
| `GlassMenu` | Organize commands into submenus with radio groups, checkboxes and shortcut hints. |
| `GlassPopover` | Show details or a few settings next to the trigger. |
| `GlassDialog` | Open a form over the page or use `alert` to ask for confirmation. |
| `GlassToaster` | Call `toast()` to send notifications. Expand the stack or swipe individual messages away. |

### Content display

| Component | Usage |
| --- | --- |
| `GlassBadge` | Mark a status like “New” with a short label. In optical mode the text can scroll in a loop. |
| `GlassCard` | Set content against frosted glass and adjust the tint and blur. |
| `GlassAccordion` | Select a heading to expand or collapse its section. Allow one or multiple sections to stay open. |

## Development

Run these commands in the root of the Vitril repository. If this is your first time, [install the dependencies](#installation) first.

### View the local docs

```sh
npm run dev -- --open /docs
```

Vite opens `/docs`, where you can try the components, inspect the Vue examples and find installation commands. Press `Ctrl+C` to stop the development server.

### Build and start the local preview

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

The build prerenders the English and Turkish pages and generates the component registry with source files, Markdown docs and `llms.txt`. Once the preview starts, open the [local docs](http://127.0.0.1:4173/docs).

## AI assistants

Give your AI assistant the generated `dist/llms.txt` file. While the local preview is running, you can also access it at [`/llms.txt`](http://127.0.0.1:4173/llms.txt).

The file indexes the Markdown docs for each component. Ask the assistant to use the component source directly and replace the sample text, data and links with your project’s content.

## License

[MIT](LICENSE)
