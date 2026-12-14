<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef } from 'vue'
import { GlassButton, GlassTabs } from '../components/liquid-glass'

defineProps<{motion:boolean}>()
const emit=defineEmits<{layer:[number]}>()
const tabs=[{value:'day',label:'Day'},{value:'week',label:'Week'},{value:'month',label:'Month'}]
const range=shallowRef('week')
const dense=shallowRef(false)
const animatedRegion=shallowRef<HTMLElement>()
const visible=shallowRef(false)
const cards=computed(()=>Array.from({length:dense.value?30:8},(_,i)=>i+1))
let observer:IntersectionObserver|undefined
onMounted(()=>{
 if(!animatedRegion.value)return
 observer=new IntersectionObserver(([entry])=>visible.value=entry.isIntersecting)
 observer.observe(animatedRegion.value)
})
onScopeDispose(()=>observer?.disconnect())
</script>

<template>
 <section id="stress" class="scroll-mt-20">
  <h2 class="mb-4 text-[1.3rem] font-semibold leading-tight tracking-tight">04 / 渲染压力场景</h2>
  <div class="relative overflow-hidden rounded-[26px] border border-border p-4 sm:p-6" data-showcase-scene data-performance-tier="lightweight">
   <div class="relative isolate mb-5 flex flex-wrap items-center justify-between gap-3">
    <div ref="animatedRegion" class="aurora-clip pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
     <div class="aurora-ribbon absolute inset-y-0 left-0 w-[min(55%,22rem)]" :class="motion && visible && 'aurora-run'"/>
    </div>
    <div><h3 class="font-display text-2xl">动态背景 × 嵌套滚动 × 高密度</h3><p class="mt-1 text-sm text-muted-foreground">保留半透明层、层次和手势反馈，不逐帧重算折射，优先让滚动和交互流畅。</p></div>
    <GlassButton :render-glass="false" :aria-pressed="dense" @click="dense=!dense">密度：{{dense?'30':'8'}}</GlassButton>
   </div>
   <div class="stress-pane flex max-h-[28rem] min-h-0 flex-col overflow-hidden rounded-[20px] border border-border bg-[#f0f3fa] dark:bg-[#222632]">
    <div class="shrink-0 px-3 pt-3 pb-2">
     <div class="rounded-[20px] border border-border bg-background p-3">
      <GlassTabs v-model="range" :render-glass="false" aria-label="Scene range" :options="tabs" />
     </div>
    </div>
    <div role="region" tabindex="0" class="stress-scroller min-h-0 overflow-y-auto overscroll-contain px-3 pt-1 pb-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#3291ff]" aria-label="渲染压力滚动区">
     <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      <div v-for="n in cards" :key="n" :data-scene-card="n" class="h-28 rounded-[20px] border border-border bg-white p-3 dark:bg-[#282828]">
       <p class="font-mono text-caption text-muted-foreground">LAYER / {{String(n).padStart(2,'0')}}</p>
       <button type="button" class="mt-3 whitespace-nowrap rounded-full border border-border bg-background px-3 py-1.5 text-ui font-medium focus-visible:outline-2 focus-visible:outline-[#3291ff] active:scale-95 sm:px-4" @click="emit('layer',n)">Layer {{n}}</button>
      </div>
     </div>
    </div>
   </div>
  </div>
 </section>
</template>

<style scoped>
/* Keep one plain scrolling surface. Per-card visibility locks and alpha groups
   made Chromium rebuild paint layers while this pane was moving. */
.aurora-clip,.stress-pane{contain:layout paint}
.aurora-ribbon{background:radial-gradient(ellipse,#a5def4 0%,transparent 70%);opacity:.45}
.aurora-run{animation:aurora-drift 9s ease-in-out infinite alternate}
@keyframes aurora-drift{to{transform:translateX(60%)}}
@media(prefers-reduced-motion:reduce){.aurora-run{animation:none}}
</style>
