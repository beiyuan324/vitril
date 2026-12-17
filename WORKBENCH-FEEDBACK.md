# 工作台状态组件

这些组件只有 CSS 和 Vue 依赖，适合放在列表、表格和弹窗内。不启用玻璃采样、画布或 JavaScript 动画。

| 组件 | 用法 |
| --- | --- |
| `GlassProgress` | `value` 为进度值，`max` 默认为 100。没有数值或传 `null` 时显示不定进度。用 `label` 或 `aria-labelledby` 描述操作，必要时可加 `aria-valuetext`。默认不播放动画；用 `animated` 可启用，并遵循系统减少动态效果设置。 |
| `GlassAlert` | `variant` 支持 `info`、`success`、`warning`、`danger`。正文为默认插槽；可用 `title` 属性或同名插槽，以及 `icon`、`actions` 插槽。静态内容默认不打断读屏；对已挂载内容的更新可配 `announce="polite"`，确需打断时才用 `assertive`。操作按钮应放在 `actions`，不混在播报文本内。 |
| `GlassSkeleton` | `variant` 支持 `line`、`rect`、`circle`，可用 CSS 尺寸字符串设置 `width`、`height`。骨架不参与读屏；由调用方把 `aria-busy` 设置在加载区域。默认静止，只有显式 `animated` 且系统允许时才运行脉冲。 |
| `GlassEmpty` | 支持 `title`、`description`，可用默认插槽替换说明，以 `title`、`icon`、`actions` 定制内容。若组件已挂载且文本更新代表搜索结果变化，可用 `announce` 礼貌通知。若整块是条件挂载，不依赖首次挂载即时播报，可将结果摘要写入页面上一直挂载的状态区域。 |

```vue
<script setup>
import { GlassAlert, GlassEmpty, GlassProgress, GlassSkeleton } from '@beiyuan324/vitril'
import '@beiyuan324/vitril/style.css'

defineProps({
  loading: Boolean,
  progress: Number,
  rows: { type: Array, default: () => [] },
  error: String,
})
defineEmits(['clear'])
</script>

<template>
  <section :aria-busy="loading">
    <template v-if="loading">
      <GlassProgress label="导入进度" :value="progress" />
      <GlassSkeleton variant="rect" height="3rem" />
    </template>
    <GlassAlert v-else-if="error" variant="danger" title="导入失败">{{ error }}</GlassAlert>
    <GlassEmpty v-else-if="!rows.length" title="没有匹配的账号" description="清除筛选条件后重试。">
      <template #actions><button type="button" @click="$emit('clear')">清除筛选</button></template>
    </GlassEmpty>
    <ul v-else><li v-for="row in rows" :key="row.id">{{ row.name }}</li></ul>
  </section>
</template>
```
