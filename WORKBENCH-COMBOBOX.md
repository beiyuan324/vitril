# 工作台组合框

`GlassCombobox` 用于搜索和选择分类。项目可用 `v-model` 获取选择值，用 `v-model:query` 获取搜索草稿。空选择为 `null`；数字 `0`、字符串 `"0"` 和空字符串是三个不同的选项值。同一类型的值在同一组选项中必须唯一。

```vue
<script setup>
import { ref } from 'vue'
import { GlassCombobox } from '@beiyuan324/vitril'
import '@beiyuan324/vitril/style.css'

const category = ref(null)
const query = ref('')
const options = [{ value: 1, label: '写作' }, { value: 2, label: '编程' }]
</script>

<template>
  <GlassCombobox v-model="category" v-model:query="query" :options="options" label="分类"
    name="category" density="compact" allow-custom empty-label="没有匹配的分类"
    loading-label="正在加载…" trigger-label="显示分类" :create-label="text => '使用「' + text + '」'" />
</template>
```

- 默认按选项标签匹配；`filter-mode="external"` 时应用自行使用 query 更新结果，组件不发起请求。关闭列表或选择后清空搜索草稿。远程结果不包含已选项时，可通过 `value-label` 提供其显示标签。
- 默认仅能提交已有选项。开启 `allow-custom` 后，可选择将非空、去除首尾空白的草稿作为字符串；与现有值或标签相同（忽略大小写）时不创建重复项。
- 传入 `name` 后仅向原生表单提交已选值，未选不提交；显示文本不会当作提交值。与原生表单一致，数字在 `FormData` 中为字符串。显式 `form` 可指定所属表单；`required` 验证是否选择，可用 `required-label` 本地化验证文本。
- 可用 ArrowUp / ArrowDown 移动当前选项，Enter 选择，Escape 只关闭最上层列表。若已有可访问标签，可传入 `id` / `aria-labelledby` 绑定，或使用 `GlassFormField`。组件引用公开 `focus()` 和原生 `input`。
- `loading` 为 true 时，仍可输入，但不选择旧结果。列表与输入共享 Vitril 浮层上下文，在弹窗内无需第二套关闭或焦点逻辑。
