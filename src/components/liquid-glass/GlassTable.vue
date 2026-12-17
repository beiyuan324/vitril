<script lang="ts">
export type GlassTableColumn<Row extends object> = {
  key: string
  label: string
  align?: 'start' | 'center' | 'end'
  rowHeader?: boolean
  value?: (row: Row) => unknown
}
</script>

<script setup lang="ts" generic="Row extends object">
defineProps<{
  caption: string
  columns: readonly GlassTableColumn<Row>[]
  rows: readonly Row[]
  rowKey: (row: Row) => PropertyKey
  emptyText?: string
  density?: 'default' | 'compact'
}>()

defineSlots<{
  [name: `cell-${string}`]: (props: { row: Row; column: GlassTableColumn<Row> }) => unknown
  empty?: () => unknown
}>()

function cellText(row: Row, column: GlassTableColumn<Row>) {
  const value = column.value ? column.value(row) : row[column.key as keyof Row]
  switch (typeof value) {
    case 'string':
    case 'number':
    case 'bigint':
    case 'boolean': return value
    default: return ''
  }
}
</script>

<template>
  <div class="vitril-table-scroll" role="region" :aria-label="caption" tabindex="0">
    <table class="vitril-table" :data-density="density">
      <caption>{{ caption }}</caption>
      <thead>
        <tr>
          <th v-for="column in columns" :key="column.key" scope="col" :data-align="column.align">{{ column.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in rows" :key="rowKey(row)">
          <template v-for="column in columns" :key="column.key">
            <th v-if="column.rowHeader" scope="row" :data-align="column.align">
              <slot :name="`cell-${column.key}`" :row="row" :column="column">{{ cellText(row, column) }}</slot>
            </th>
            <td v-else :data-align="column.align">
              <slot :name="`cell-${column.key}`" :row="row" :column="column">{{ cellText(row, column) }}</slot>
            </td>
          </template>
        </tr>
        <tr v-if="rows.length === 0 && (emptyText || $slots.empty)">
          <td :colspan="Math.max(1, columns.length)"><slot name="empty">{{ emptyText }}</slot></td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
/* Set only inert, table-specific defaults on density scopes. Inheritance,
   unlike a descendant selector, chooses the nearest scope in both directions. */
:global(:where([data-vitril-density=default])) {
  --_vitril-table-scope-pad-block: .625rem;
  --_vitril-table-scope-pad-inline: .75rem;
}
:global(:where([data-vitril-density=compact])) {
  --_vitril-table-scope-pad-block: .3rem;
  --_vitril-table-scope-pad-inline: .5rem;
}
.vitril-table-scroll {
  max-inline-size: 100%;
  min-inline-size: 0;
  overflow-x: auto;
}
.vitril-table-scroll:focus-visible {
  outline: 2px solid var(--vitril-focus, currentColor);
  outline-offset: -2px;
}
.vitril-table {
  --vitril-table-pad-block: var(--_vitril-table-scope-pad-block, .625rem);
  --vitril-table-pad-inline: var(--_vitril-table-scope-pad-inline, .75rem);
  border-collapse: collapse;
  inline-size: 100%;
  color: var(--vitril-text, inherit);
}
.vitril-table[data-density=default] {
  --vitril-table-pad-block: .625rem;
  --vitril-table-pad-inline: .75rem;
}
.vitril-table[data-density=compact] {
  --vitril-table-pad-block: .3rem;
  --vitril-table-pad-inline: .5rem;
}
.vitril-table caption {
  text-align: start;
  font-weight: 600;
  padding: var(--vitril-table-pad-block) var(--vitril-table-pad-inline);
}
.vitril-table :is(th, td) {
  padding: var(--vitril-table-pad-block) var(--vitril-table-pad-inline);
  border-block-end: 1px solid var(--vitril-border, currentColor);
  text-align: start;
  vertical-align: middle;
  overflow-wrap: anywhere;
}
.vitril-table :is(th, td)[data-align=center] { text-align: center; }
.vitril-table :is(th, td)[data-align=end] { text-align: end; }
.vitril-table thead { background: var(--vitril-surface, transparent); }
@media (forced-colors: active) {
  .vitril-table-scroll:focus-visible { outline-color: Highlight; }
}
</style>
