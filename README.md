# Vitril

简体中文 · [English](README.en.md) · [日本語](README.ja.md) · [在线体验](https://beiyuan324.github.io/vitril-showcase/) · **本地文档：** `/docs` · **AI：** `/llms.txt`

Vitril 是一套 Vue 3 液态玻璃组件。切换标签时，高亮跟着选项移动；滑动确认时，手指提前松开，滑块就弹回原位。默认用 CSS 渲染玻璃质感，也可开启 WebGL 折射。MIT 许可。

## 安装

先在 Vitril 仓库启动[本地预览](#开发)，再到已配置 shadcn-vue 的项目中运行：

```sh
npx shadcn-vue@latest add http://127.0.0.1:4173/r/liquid-glass.json
```

也可以在 Vitril 仓库安装依赖后运行 `npm run bridge`，再将 [`src/components/liquid-glass/`](src/components/liquid-glass/) 整个复制到项目的同名目录。需要 Vue 3.5、Tailwind CSS v4、Vue JSX 支持和 `reka-ui@2.12.0`。下例中 `@/` 指向 `src/`。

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

## 组件

按你想让用户做的动作来选。

| 动作 | 组件 | 用法 |
| --- | --- | --- |
| 点击 | `GlassButton` | 透明或着色按钮。用 `as-child` 给现有链接套上按钮样式。 |
| 合拢 | `GlassActionButton` | 执行异步操作时，箭头融入按钮，文字可从「保存中」变为「已保存」。 |
| 切换 | `GlassTabs` | 在一组选项间移动高亮，支持拖动和方向键。 |
| 流动 | `GlassBadge` | 用短标签标出「新品」等状态，光学模式下文字可循环滚动。 |
| 拖动 | `GlassSlideToConfirm` | 拖到底才执行操作，中途松开会回弹。也可以按住空格或回车确认。 |
| 承载 | `GlassCard` | 用磨砂玻璃衬托内容，可调节底色和模糊程度。 |
| 组合 | `GlassButtonGroup` | 把相关操作横排或竖排成工具栏，用方向键在按钮间移动。 |
| 下拉 | `GlassDropdownMenu` | 从按钮展开一组常用操作，例如重命名、移动、归档。 |
| 展开 | `GlassPopover` | 在触发位置旁展示详情或一小组设置。 |
| 分级 | `GlassMenu` | 用子菜单组织多级操作，可加入单选项、复选项和快捷键提示。 |
| 弹出 | `GlassDialog` | 在当前页面上打开表单，或用 `alert` 请求确认。 |
| 折叠 | `GlassAccordion` | 点击标题展开内容，可一次展开一项或多项。 |
| 提醒 | `GlassToaster` | 用 `toast()` 发送通知。多条通知叠放，可展开查看或逐条滑走。 |
| 滚动 | `GlassDateReel` | 转动滚轮选择日期和时间，可设置分钟间隔和 12 或 24 小时制。 |
| 翻页 | `sweepPage` | 用一道色带过渡到新页面。这个函数可指定起始位置和四种颜色。 |
| 调节 | `RangeSlider` | 拖动滑块或按方向键调节数值，可设置上下限和步长。 |
| 开关 | `Switch` | 点击滑钮，立即开启或关闭一项设置。 |
| 勾选 | `Checkbox` | 勾选独立选项。设置 `name` 后，选中值会随表单提交。 |
| 查找 | `GlassSearch` | 同时搜索多个来源，或限定一个来源。支持异步结果。 |
| 输入 | `GlassInput` | 输入文本，一键清空，校验失败时在字段旁显示原因。 |
| 选择 | `GlassSelect` | 从列表中选择一项，用 `v-model` 读取或更新选中值。 |

在本地文档中可以试用组件、查看 Vue 示例源码和安装命令。

## AI 助手

把构建生成的 `dist/llms.txt` 交给助手。它会列出各组件的 Markdown 文档。请让助手直接使用组件源码，把示例里的文案、数据和链接换成你的内容。

## 开发

在 Vitril 仓库根目录使用 Node.js 24：

```sh
npm ci
npm run dev -- --open /docs  # 用 Vite 打开组件文档，按 Ctrl+C 停止
npm run build                # 预渲染英文和土耳其文页面，生成组件源、Markdown 和 llms.txt
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

## 许可证

[MIT](LICENSE)
