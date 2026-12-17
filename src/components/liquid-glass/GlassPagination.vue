<script setup lang="ts">
import { computed, nextTick, shallowRef } from 'vue'

const model = defineModel<number>({default:1})
const props = withDefaults(defineProps<{
  pageCount:number
  nearby?:number
  label?:string
  previousLabel?:string
  nextLabel?:string
  pageLabel?:(page:number)=>string
  density?:'default'|'compact'
}>(),{nearby:1,label:'Pagination',previousLabel:'Previous page',nextLabel:'Next page'})
const list = shallowRef<HTMLUListElement>()
const count = computed(() => Number.isFinite(props.pageCount)
  ? Math.max(0,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(props.pageCount)))
  : 0)
const clamp = (page:number) => Math.max(1,Math.min(count.value,Number.isFinite(page) ? Math.floor(page) : 1))
const current = computed(() => count.value ? clamp(model.value) : 0)
const items = computed(() => {
  const total = count.value
  if (!total) return []
  const nearby = Math.min(3,Math.max(0,Number.isFinite(props.nearby) ? Math.floor(props.nearby) : 1))
  if (total <= Math.max(7,nearby * 2 + 5)) return Array.from({length:total},(_,i) => i + 1)
  const start = Math.max(2,Math.min(current.value - nearby,total - 1 - nearby * 2))
  const end = start + nearby * 2
  const rows:Array<number|'before'|'after'> = [1]
  if (start > 2) rows.push(start === 3 ? 2 : 'before')
  for (let page=start;page<=end;page++) rows.push(page)
  if (end < total - 1) rows.push(end === total - 2 ? total - 1 : 'after')
  rows.push(total)
  return rows
})
async function choose(page:number,event:MouseEvent) {
  const to=clamp(page)
  if (!count.value || to === current.value) return
  const origin=event.currentTarget as HTMLButtonElement
  model.value=to
  await nextTick()
  // A previous/next button can become disabled after a valid click.
  // Restore focus locally without overriding a caller-selected focus target.
  const active=origin.ownerDocument.activeElement
  if (origin.isConnected && origin.disabled && (active===origin || active===origin.ownerDocument.body))
    list.value?.querySelector<HTMLButtonElement>('button[aria-current=page]')?.focus({preventScroll:true})
}
const base='grid cursor-pointer place-items-center rounded-md px-2 font-medium tabular-nums select-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--vitril-focus,#1b5bcc)] disabled:cursor-not-allowed disabled:opacity-40 aria-[current=page]:bg-[var(--vitril-primary,#1b5bcc)] aria-[current=page]:text-white forced-colors:aria-[current=page]:underline'
const sizing=computed(()=>props.density==='compact'?'min-h-8 min-w-8 text-xs':'min-h-10 min-w-10 text-sm')
</script>
<template>
  <nav :aria-label="label" class="min-w-0 text-[var(--vitril-text,var(--_text,#0b0b0c))] dark:[--_text:#f3f3f5]">
    <ul ref="list" class="m-0 flex list-none flex-wrap items-center gap-1 p-0">
      <li><button type="button" :aria-label="previousLabel" :disabled="current <= 1" :class="[base,sizing]" @click="choose(current - 1,$event)">
        <slot name="previous"><svg aria-hidden="true" class="size-4 rtl:rotate-180" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="m15 6-6 6 6 6" /></svg></slot>
      </button></li>
      <li v-for="item in items" :key="item">
        <button v-if="typeof item === 'number'" type="button" :class="[base,sizing]"
          :aria-label="pageLabel ? pageLabel(item) : 'Page ' + item" :aria-current="item === current ? 'page' : undefined"
          @click="choose(item,$event)">{{item}}</button>
        <span v-else class="px-1 text-center" aria-hidden="true">…</span>
      </li>
      <li><button type="button" :aria-label="nextLabel" :disabled="current >= count" :class="[base,sizing]" @click="choose(current + 1,$event)">
        <slot name="next"><svg aria-hidden="true" class="size-4 rtl:rotate-180" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="m9 6 6 6-6 6" /></svg></slot>
      </button></li>
    </ul>
  </nav>
</template>
