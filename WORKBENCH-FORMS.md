# 工作台表单组件

`GlassFormField` 通过默认插槽将 `attrs` 绑定到实际控件。标签会聚焦原生控件，帮助文本与错误使用 `aria-describedby` 关联。可用 `label`、`description` 和 `error` 同名插槽替换文案。原生控件可直接绑定 `attrs`；需要 `invalid` 属性的组件可单独接收插槽中的 `invalid`。如果错误区域需要播报动态更新，可设置 `announce-errors`；静态错误不强制播报。

`GlassPasswordInput` 保留 `name`、`required`、`autocomplete` 等原生能力。点击显示按钮不会复制数据；离开控件、禁用或重置后重新隐藏。用于密码时按用途提供 `autocomplete="current-password"` 或 `autocomplete="new-password"`。 组件省略服务端密码输入值，但无法阻止应用把初始状态序列化到 HTML；请勿提前填入已有密码或 2FA 密钥，也不要把它们写入页面状态。

`GlassNumberInput` 使用原生数字输入，模型为 `number | null`：清空是 `null`，`0` 是可提交数值。支持 `min`、`max`、`step`；默认 `step="any"`，允许小数。默认保留原生校验，若希望离焦时自动限制在范围内，可设置 `clamp-on-blur`。输入法组合未完成及原生输入错误不会覆盖模型。小数点键盘与格式由浏览器、语言配置和系统输入法决定；组件不会自行猜测分隔符。原生表单以字符串提交数值。

`GlassPagination` 的 `page-count` 为总页数，`v-model` 为从 1 起的当前页。空结果传 `0`，不显示虚构页码。总页数变化时，显示会限制在有效区间，模型只在用户选择时更新；请求数据前由调用方同步其当前页。支持 `density="compact"`、`label`、`previous-label`、`next-label`、`page-label`（函数）及方向图标插槽。

```vue
<script setup>
import { ref } from 'vue'
import { GlassFormField, GlassNumberInput, GlassPagination, GlassPasswordInput } from '@beiyuan324/vitril'
import '@beiyuan324/vitril/style.css'

const password = ref('')
const price = ref(null)
const page = ref(1)
</script>

<template>
  <GlassFormField v-slot="{ attrs }" label="新密码" required>
    <GlassPasswordInput v-bind="attrs" v-model="password" name="password" autocomplete="new-password" reveal-label="显示密码" />
  </GlassFormField>
  <GlassFormField v-slot="{ attrs }" label="最低价格" description="可留空">
    <GlassNumberInput v-bind="attrs" v-model="price" name="minPrice" :min="0" :step="0.01" />
  </GlassFormField>
  <GlassPagination v-model="page" :page-count="20" density="compact"
    label="结果分页" previous-label="上一页" next-label="下一页" :page-label="n => '第 ' + n + ' 页'" />
</template>
```
