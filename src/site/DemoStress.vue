<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef } from 'vue'
import { GlassButton, GlassCard } from '../components/liquid-glass'
import DemoStressTabs from './DemoStressTabs.vue'

defineProps<{motion:boolean}>()
const emit=defineEmits<{layer:[number]}>()
const dense=shallowRef(false)
const animatedRegion=shallowRef<HTMLElement>()
const stickyTabs=shallowRef<HTMLElement>()
const visible=shallowRef(false)
const cards=computed(()=>Array.from({length:dense.value?30:8},(_,i)=>i+1))
let observer:IntersectionObserver|undefined
let stopMeasuring:(()=>void)|undefined
let inViewport=false
function syncVisibility(){visible.value=inViewport&&!document.hidden}
onMounted(()=>{
 const region=animatedRegion.value
 if(!region)return
 let inset=-1
 const observe=(top:number)=>{
  if(top===inset)return
  inset=top
  observer?.disconnect()
  observer=new IntersectionObserver((entries,source)=>{
   if(source!==observer)return
   inViewport=entries[entries.length-1].intersectionRatio>0
   syncVisibility()
  },{rootMargin:`-${top}px 0px 0px`,threshold:1e-6})
  observer.observe(region)
 }
 // Intersection alone counts pixels behind the opaque chapter bar. It can
 // wrap with font changes; on short screens Demo lets it scroll away.
 const bar=region.closest('main')?.querySelector<HTMLElement>(':scope > nav')
 if(bar){
  const short=matchMedia('(max-height:10rem)')
  let height=0
  const update=()=>observe(short.matches?0:height)
  const size=new ResizeObserver(([entry])=>{
   height=Math.floor(entry.borderBoxSize?.[0]?.blockSize??bar.offsetHeight)
   update()
  })
  size.observe(bar,{box:'border-box'})
  short.addEventListener('change',update)
  stopMeasuring=()=>{
   size.disconnect()
   short.removeEventListener('change',update)
  }
 }else observe(0)
 document.addEventListener('visibilitychange',syncVisibility)
})
onScopeDispose(()=>{
 stopMeasuring?.()
 observer?.disconnect()
 observer=undefined
 document.removeEventListener('visibilitychange',syncVisibility)
})
function revealFocusedCard(event:FocusEvent) {
 const button=event.target
 const scroller=event.currentTarget
 if(!(button instanceof HTMLButtonElement)||!(scroller instanceof HTMLElement)||
    !button.matches(':focus-visible')||!button.closest('[data-scene-card]')||!stickyTabs.value)return
 // Finish the browser's own focus scrolling first. Then correct cases where
 // focus sits inside the scrollport but behind the sticky header.
 requestAnimationFrame(()=>{
  if(document.activeElement!==button||!stickyTabs.value)return
  const overlap=stickyTabs.value.getBoundingClientRect().bottom+4-button.getBoundingClientRect().top
  if(overlap>0)scroller.scrollTo({top:scroller.scrollTop-Math.ceil(overlap),behavior:'instant'})
 })
}

</script>

<template>
 <section id="stress" class="scroll-mt-20">
  <h2 class="mb-4 text-[1.3rem] font-semibold leading-tight tracking-tight">04 / 渲染压力场景</h2>
  <div class="site-frame relative overflow-hidden rounded-[26px] border border-border p-4 sm:p-6" data-showcase-scene data-performance-tier="lightweight">
   <div class="relative isolate mb-5 flex flex-wrap items-center justify-between gap-3">
    <div ref="animatedRegion" class="aurora-clip pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
     <div class="aurora-ribbon absolute inset-y-0 left-0 w-[min(55%,17rem)]" :class="motion && visible && 'aurora-run'"/>
    </div>
    <div><h3 class="font-display text-2xl">动态背景 × 嵌套滚动 × 高密度</h3><p class="mt-1 text-sm text-muted-foreground">保留半透明层、层次和手势反馈，不逐帧重算折射，优先让滚动和交互流畅。</p></div>
    <GlassButton :render-glass="false" :aria-pressed="dense" @click="dense=!dense">密度：{{dense?'30':'8'}}</GlassButton>
   </div>
   <div class="stress-frame relative rounded-[20px] border border-border bg-[#f0f3fa] dark:bg-[#222632]">
    <div role="region" tabindex="0" class="stress-scroller relative overflow-auto overscroll-contain bg-inherit" aria-label="渲染压力滚动区" @focusin="revealFocusedCard">
     <!-- Let the top gap scroll away so cards cannot peek above the pinned tabs. -->
     <div ref="stickyTabs" data-stress-tabs-bar class="sticky top-0 z-10 mb-3 rounded-[20px] border border-border bg-background p-3">
      <DemoStressTabs />
     </div>
     <!-- At larger font settings two columns would clip the buttons, even with no page overflow. -->
     <div class="grid grid-cols-1 gap-3 min-[20rem]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
      <!-- Tiles depend only on their number, not ribbon visibility or motion. -->
      <GlassCard v-for="n in cards" :key="n" v-memo="[n]" :data-scene-card="n" :render-glass="false" :shadow="false" :tint="1" class="stress-tile min-h-28 rounded-[20px] border border-border p-3">
       <p class="font-mono text-caption opacity-70">LAYER / {{String(n).padStart(2,'0')}}</p>
       <button type="button" class="mt-3 whitespace-nowrap rounded-full border border-border bg-background px-3 py-1.5 text-ui sm:px-4 font-medium focus-visible:outline-2 focus-visible:outline-[#3291ff] active:scale-95" @click="emit('layer',n)">Layer {{n}}</button>
      </GlassCard>
     </div>
    </div>
   </div>
  </div>
 </section>
</template>

<style scoped>
.aurora-clip,.stress-scroller,.stress-tile{contain:layout paint}
/* A 7px static rim keeps the rectangular scrollport inside each 20px
   corner. Split the original 12px gap so tile positions and travel stay put. */
.stress-frame {
 --rim:7px;
 --gap:max(0px,3 * var(--spacing) - var(--rim));
 padding:var(--rim);
}
/* Keep fractional hit testing in the static top gutter off the moving cards.
   The empty pseudo-element is outside the scrollport and cannot take focus. */
.stress-frame::after {
 content:"";
 position:absolute;
 inset:0 var(--rim) auto;
 height:var(--rim);
}
.stress-scroller {
 max-height:calc(min(28rem,448px) - 2 * (1px + var(--rim)));
 padding:0 var(--gap) var(--gap);
}
.stress-scroller > [data-stress-tabs-bar]{margin-top:var(--gap)}
@supports selector(:has(*)) {
 /* An outline on the scrollport's parent repaints it on every keyboard
    scroll. Keep the ring on a stationary box, just inside the frame's
    1px border and 20px corners. The outline itself adds no scroll area. */
 .stress-frame:has(> .stress-scroller:focus-visible)::before {
  content:"";
  position:absolute;
  inset:0;
  pointer-events:none;
  border-radius:19px;
  outline:2px solid #3291ff;
  outline-offset:-1px;
 }
 .stress-scroller:focus-visible{outline:none}
}
/* Observe only the glow's height. The wrapped toolbar can still be visible
   after the glow has scrolled entirely offscreen. */
.aurora-clip{max-height:4rem}
.aurora-ribbon{background:radial-gradient(ellipse,rgb(165 222 244 / .45),transparent 70%)}
.aurora-run{animation:aurora-drift 9s ease-in-out infinite alternate;will-change:transform}
@keyframes aurora-drift{to{transform:translateX(60%)}}
@media(prefers-reduced-motion:reduce){.aurora-run{animation:none;will-change:auto}}
</style>
