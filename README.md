# Vitril

简体中文 · [English](README.en.md) · [日本語](README.ja.md) · [在线体验](https://beiyuan324.github.io/vitril-showcase/)

Vitril 是一套 Vue 3 液态玻璃组件，默认使用 CSS 渲染玻璃效果，也可启用 WebGL 折射。切换标签时，高亮会移到新选项。滑动确认时，如果提前松手，滑块会弹回原位。

## 安装

目标项目需要 Vue 3.5、Tailwind CSS v4、Vue JSX 支持和 `reka-ui@2.12.0`。在 Vitril 仓库根目录使用 Node.js 24 安装依赖。

```sh
npm ci
```

### 使用 shadcn-vue 安装

在 Vitril 仓库根目录[构建并启动本地预览](#构建并启动本地预览)。保持预览服务运行，另开终端，在已配置 shadcn-vue 的目标项目中执行以下命令。

```sh
npx shadcn-vue@latest add http://127.0.0.1:4173/r/liquid-glass.json
```

### 手动复制组件

在 Vitril 仓库根目录运行 `npm run bridge`，然后将 [`src/components/liquid-glass/`](src/components/liquid-glass/) 整个目录复制到目标项目的相同路径。

## 使用示例

下例中的 `@/` 指向 `src/`。使用 `material="tinted"` 为按钮着色，或用 `as-child` 将按钮样式应用到链接。

```vue
<script setup lang="ts">
import { GlassButton } from '@/components/liquid-glass'
</script>

<template>
  <GlassButton>新建</GlassButton>
  <GlassButton material="tinted" class="bg-indigo-600 text-white">保存</GlassButton>
  <GlassButton as-child><a href="/docs">查看文档</a></GlassButton>
</template>
```

## 组件与函数

### 按钮与导航

| 组件或函数 | 用法 |
| --- | --- |
| `GlassButton` | 显示透明或着色按钮，也可用 `as-child` 为链接应用按钮样式。 |
| `GlassActionButton` | 执行异步操作时，箭头会融入按钮。按钮文字可从「保存中」变为「已保存」。 |
| `GlassButtonGroup` | 将相关按钮横排或竖排成工具栏。用方向键在按钮间移动焦点。 |
| `GlassSlideToConfirm` | 拖到底才执行操作，中途松手会回弹。也可按住空格键或回车键确认。 |
| `GlassTabs` | 通过拖动或方向键切换标签，高亮随选中项移动。 |
| `sweepPage` | 用色带过渡到新页面。调用时可指定起始位置和四种颜色。 |

### 表单与搜索

| 组件 | 用法 |
| --- | --- |
| `GlassInput` | 输入文本或一键清空。校验失败时，字段旁会显示原因。 |
| `GlassSearch` | 同时搜索多个来源，或限定在一个来源内搜索。支持异步返回结果。 |
| `GlassSelect` | 从列表中选择一项。用 `v-model` 读取或更新选中值。 |
| `Checkbox` | 勾选独立选项。设置 `name` 后，选中值会随表单提交。 |
| `Switch` | 点击开关即可开启或关闭一项设置。 |
| `RangeSlider` | 拖动滑块或按方向键调节数值。可设置上下限和步长。 |
| `GlassDateReel` | 滚动选择日期和时间。可设置分钟间隔，并选择 12 小时制或 24 小时制。 |

### 菜单、弹窗与通知

| 组件 | 用法 |
| --- | --- |
| `GlassDropdownMenu` | 点击按钮展开常用操作，例如重命名、移动和归档。 |
| `GlassMenu` | 用子菜单组织多级操作。可添加单选项、复选项和快捷键提示。 |
| `GlassPopover` | 在触发位置旁显示详情或一组设置。 |
| `GlassDialog` | 在当前页面打开表单，或用 `alert` 请求用户确认。 |
| `GlassToaster` | 调用 `toast()` 发送通知。多条通知会叠放，可展开查看或逐条滑走。 |

### 内容展示

| 组件 | 用法 |
| --- | --- |
| `GlassBadge` | 用「新品」等短标签标记状态。光学模式下，文字可循环滚动。 |
| `GlassCard` | 在磨砂玻璃背景上展示内容。可调节底色和模糊程度。 |
| `GlassAccordion` | 点击标题展开或折叠内容。可设置为一次展开一项或多项。 |

## 开发

以下命令在 Vitril 仓库根目录运行。首次使用时，先按[安装](#安装)说明安装依赖。

### 查看本地文档

```sh
npm run dev -- --open /docs
```

Vite 会打开 `/docs`。你可以在这里试用组件、查看 Vue 示例源码和安装命令。按 `Ctrl+C` 停止开发服务。

### 构建并启动本地预览

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

构建会预渲染英文和土耳其文页面，并生成组件源码、Markdown 文档和 `llms.txt`。预览服务启动后，可访问[本地文档](http://127.0.0.1:4173/docs)。

## AI 助手

将构建生成的 `dist/llms.txt` 提供给 AI 助手。本地预览启动后，也可通过 [`/llms.txt`](http://127.0.0.1:4173/llms.txt) 访问该文件。

文件列出了各组件的 Markdown 文档。让助手直接使用组件源码，并将示例中的文案、数据和链接替换为项目内容。

## 许可证

[MIT](LICENSE)
