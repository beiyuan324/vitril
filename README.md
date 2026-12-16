# Vitril

**简体中文** · [English](README.en.md) · [日本語](README.ja.md)

**Vue 3 液态玻璃组件库。** 用 `v-model` 控制开关和滑块，在对话框里嵌入选择器。默认用 CSS 呈现半透明质感，需要玻璃折射时再开启 WebGL2。

[组件清单](DEMO-COVERAGE.md) · [Demo 源码](src/site/Demo.vue) · [接入项目](#source) · [按钮示例](#button)

## 两步打开 Demo

使用 Node.js 24 和 npm，在仓库根目录运行：

```sh
npm ci
npm run dev -- --open /demo
```

浏览器会打开 `/demo`。如果没有自动打开，在终端显示的本地地址末尾加上 `/demo` 即可。

**试一试：** 把确认滑块拖到一半再松手，看它弹回起点。再把卡片从 8 张切换到 30 张，打开背景动画，滚动卡片区。

- **组件文档**：英文版 `/docs`，土耳其语版 `/tr/docs`。
- **离线 Demo**：运行 `npm run build:demo`，用浏览器打开 `../Vitril-Demo.html`，无需服务器。

<a name="source"></a>

## 接入项目

**`vitril` 尚未发布到 npm。** 你可以直接使用[组件源码](src/components/liquid-glass/)，也可以在仓库根目录启动本地源码注册表：

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

在预览地址下打开 `/demo` 体验生产版本，或访问 `/r/index.json` 查看可用条目。将预览地址与下列路径拼成完整 URL，传给 shadcn-vue：

| 需要什么 | 注册表路径 | 项目配置 |
| --- | --- | --- |
| 一个按钮及其依赖文件 | `/r/button.json` | Vue 3.5、Tailwind CSS 4 |
| 完整组件库 | `/r/liquid-glass.json` | 另需 [Vue JSX 插件](vite.config.ts)，条目已声明依赖 Reka UI |

直接复制源码前请先运行 `npm run bridge`，连同生成的 `reka-bridge.js` 和类型声明一起复制。注册表已包含所需文件。弹层请使用同一份 Vitril。若要与原生 Reka UI 弹层混用，请先配置 [Vite 共享弹层插件](POPUP-RETENTION.md)，否则按一次 Esc 可能关闭两层。

<a name="button"></a>

## 一个会计数的按钮

引入按钮源码后，把这段代码放到你的 `src/App.vue`。点击按钮，或聚焦后按回车，数字就会加一。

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

完整组件库的 [Vue 导出列表](src/components/liquid-glass/index.ts)还包括 `setGlassRendering`。在挂载应用前调用 `setGlassRendering('optical')` 即可启用折射。

## 开发与验证

浏览器和真机的测试方法分别见[性能测试](PERFORMANCE.md)和 [Android 真机测试](ANDROID-TEST.md)。模拟环境的帧率不能代表手机实测结果。

维护者请参阅[发布手册](RELEASING.md)。

<details>
<summary>表单、SSR 水合与兼容性</summary>

- 在 `<form>` 内设置了 `name` 的 `GlassSelect` 和 `Checkbox`，会在原生表单重置时提议恢复初始值。`GlassSelect` 的初始 `v-model` 为 `undefined` 时使用 `defaultValue`。用 `preventDefault()` 取消 `reset` 事件时，组件不会发出更新。`v-model` 由父组件控制时，父组件可以拒绝这次更新或另设值。`Switch` 的 `v-model` 仍需由应用自行重置。使用 `GlassActionButton` 提交时，在表单的 `@submit` 中校验并防止重复提交。
- 同一页面中的多个 Vue 应用应各自设置 `app.config.idPrefix`，同一应用的服务端和客户端保持一致。
- 轮播组件仍在实验阶段。详见[验收范围](ACCEPTANCE.md)。

</details>

---

[MIT 许可证](LICENSE) · [第三方声明](THIRD_PARTY_NOTICES.txt)
