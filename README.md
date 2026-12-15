# Vitril

**简体中文** · [English](README.en.md) · [日本語](README.ja.md)

Vitril 是一个 Vue 3 液态玻璃组件库，默认用 CSS 实现半透明效果，也可以开启 WebGL2 模拟玻璃折射。

[运行演示](#try-the-demo) · [使用组件](#use-the-components) · [组件清单](DEMO-COVERAGE.md) · [开发与测试](#development)

<a name="try-the-demo"></a>

## 运行演示

使用 Node.js 24 和 npm，在仓库根目录运行：

```sh
npm ci
npm run dev
```

在 Vite 输出的地址末尾加上 `/demo`，用浏览器打开。试试把确认滑块拖到一半再松手，在对话框里展开下拉选择框，或在背景动画播放时把卡片从 8 张切换到 30 张。

- **组件示例**：访问英文文档 `/docs` 或土耳其语文档 `/tr/docs`。
- **离线演示**：运行 `npm run build:demo`，用浏览器打开 `../Vitril-Demo.html` 即可，无需启动服务器。

<a name="use-the-components"></a>

## 使用组件

`vitril` 的 npm 包仍在开发中，尚未发布。你可以直接使用 [Vue 源码](src/components/liquid-glass/)，也可以启动本地组件注册表：

```sh
npm run build
npm run preview -- --host 127.0.0.1
```

在预览服务器上打开 `/demo` 体验生产版本，或访问 `/r/index.json` 浏览所有组件条目。

在已配置 Tailwind CSS 4 和 [Vue JSX 插件](vite.config.ts)的 Vue 3 项目中，将预览服务器地址和下列路径拼成完整 URL，传给 shadcn-vue：

| 路径 | 内容 |
| --- | --- |
| `/r/button.json` | 单个按钮组件及其所需文件 |
| `/r/liquid-glass.json` | 完整组件库，依赖 Reka UI |

为保持兼容，注册表沿用原有的 `liquid-glass` 路径。添加完整组件库后，在 `src/App.vue` 中试试这个例子：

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

更多用法见 [Vue 导出列表](src/components/liquid-glass/index.ts)和[演示源码](src/site/Demo.vue)。如需开启折射效果，请在挂载应用前调用 `setGlassRendering('optical')`。

<a name="development"></a>

## 开发与测试

| 命令 | 检查内容 |
| --- | --- |
| `npm run typecheck` | TypeScript 和 Vue 模板 |
| `npm run test:selfcheck` | 在 Linux 上检查生产构建、组件交互、离线回退和模拟触控 |
| `npm run test:demo:layout` | 构建后，检查四种宽度下的浅色和深色布局 |

浏览器和真机的测试方法分别见[性能测试](PERFORMANCE.md)和 [Android 真机测试](ANDROID-TEST.md)。模拟环境的帧率不能代表手机实测结果。

维护者请参阅[发布手册](RELEASING.md)。

<details>
<summary>表单、SSR 水合与兼容性</summary>

- 原生表单重置会还原 `GlassInput`。对于 `GlassSelect`、`Checkbox` 和 `Switch`，请自行重置 `v-model` 绑定的值。
- `GlassActionButton` 默认为 `type="button"`。用作提交按钮时，请在表单的 `@submit` 处理函数中校验数据并防止重复请求。即使浏览器的原生校验拦截了提交，按钮的操作仍可能执行。
- 同一文档中有多个 Vue 应用时，请为每个应用设置不同的 `app.config.idPrefix`。同一应用的服务端和客户端应使用相同的前缀。
- [58 条预渲染路由](ACCEPTANCE.md)沿用 React 原项目的 URL 结构。组件 API 遵循 Vue 惯例。轮播组件仍处于实验阶段。

</details>

## 致谢与许可

Vitril 基于 Bilal Abdullah Gürşen 的 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass)（提交 `ce60ac1`）开发。详见 [MIT 许可证](LICENSE)和[字体声明](THIRD_PARTY_NOTICES.txt)。

[GlassCounter](src/components/liquid-glass/GlassCounter.ts) 的动画改编自 [Transitions.dev](https://github.com/Jakubantalik/transitions.dev/blob/main/LICENSE)。是否获准将这部分代码随组件库一同分发，仍需确认。
