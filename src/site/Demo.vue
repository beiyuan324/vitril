<script setup lang="ts">
import { exampleDialogFocus, vExamplePopoverFocus } from './exampleDialogFocus'
import { computed, nextTick, onMounted, onScopeDispose, onUnmounted, shallowRef } from 'vue'
import {
 GlassActionButton, GlassAccordion, GlassBadge, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator, GlassButtonGroupText,
 GlassCard, GlassCarousel, GlassCounter, GlassDateReel, GlassDialog, GlassDropdownMenu, GlassInput, GlassMenu, GlassPopover,
 GlassSearch, GlassSelect, GlassSlideToConfirm, GlassTabs, GlassToaster, Checkbox, RangeSlider, Switch, createToaster, sweepFrom, sweepPage,
} from '../components/liquid-glass'
import DemoStress from './DemoStress.vue'
import { useTheme } from './theme'
import type { GlassMenuEntry } from '../components/liquid-glass/GlassMenu.vue'
import { setGlassTempo } from '../components/liquid-glass/engine'
import { usesPerformanceGlass } from '../components/liquid-glass/render-budget'
const nav=[['core','基础组件'],['forms','表单和手势'],['layers','浮层和内容'],['stress','渲染压力场景']]
const section=shallowRef('core')
const chapterNav=shallowRef<HTMLElement>()
const layerExamples=shallowRef<HTMLElement>()
const layerVisit=shallowRef(0)
function syncChapter(event?:HashChangeEvent){
 const id=window.location.hash.slice(1)
 const destination=nav.some(([chapter])=>chapter===id)?id:'core'
 const changed=destination!==section.value
 section.value=destination
 // Back/Forward between chapters should not retain a focus trap from the
 // old example. Dispose its trigger with its nested scopes, so their close
 // handlers cannot move the viewport back to an obsolete chapter.
 if(!event||!changed||new URL(event.oldURL).pathname!==window.location.pathname
   ||!layerExamples.value?.querySelector('[aria-haspopup][aria-expanded=true]'))return
 const visit=++layerVisit.value
 // The hash event observes the browser's restored viewport. Releasing
 // a modal scroll lock can put it back at the old position one frame later.
 const left=scrollX,top=scrollY
 opened.value=false
 void nextTick(()=>requestAnimationFrame(()=>{
  if(visit!==layerVisit.value||section.value!==destination||!chapterNav.value?.isConnected)return
  window.scrollTo({left,top,behavior:'instant'})
  chapterNav.value.querySelector<HTMLElement>('[aria-current=location]')?.focus({preventScroll:true})
 }))
}
const saved=shallowRef(false), brightness=shallowRef(46), online=shallowRef(true), alerts=shallowRef(true)
const view=shallowRef('week'), role=shallowRef<string|null>('editor'), title=shallowRef('Vitril'), invalid=shallowRef(false)
const date=shallowRef('2026-12-14T09:30'), slide=shallowRef(0), accordion=shallowRef<string>()
const message=shallowRef('就绪'), motion=shallowRef(true), quick=shallowRef(false)
const [theme,setTheme]=useTheme()
const dark=computed(()=>theme.value==='dark')

const changing=shallowRef(false), sweepControl=shallowRef<HTMLElement>(), opened=shallowRef(false)
const toaster=createToaster()
// Cancel page-owned demo work on navigation. Resolve interrupted actions
// without letting a late success recreate a notification on a disposed page.
let disposed=false
const delays=new Set<()=>void>()
const latency=(ms=420,signal?:AbortSignal)=>new Promise<boolean>(resolve=>{
 if(disposed||signal?.aborted)return resolve(false)
 // A new query cancels its predecessor immediately, not after its timeout.
 const finish=(completed:boolean)=>{
  delays.delete(cancel)
  signal?.removeEventListener('abort',cancel)
  resolve(completed)
 }
 const cancel=()=>{clearTimeout(id);finish(false)}
 const id=setTimeout(()=>finish(true),ms)
 delays.add(cancel)
 signal?.addEventListener('abort',cancel,{once:true})
})
const tabs=[{value:'day',label:'Day'},{value:'week',label:'Week'},{value:'month',label:'Month'}]
const roles=[{value:'editor',label:'Editor'},{value:'admin',label:'Admin'},{value:'viewer',label:'Viewer'},{value:'archived',label:'Archived',disabled:true}]
const examples=[
 {value:'appearance',label:'外观',description:'带半透明背景、键盘导航和动态高度的内容。'},
 {value:'notifications',label:'通知',description:'切换后，上方和下方的面板让出渲染空间。'},
 {value:'access',label:'访问权限',description:'也可以用上、下、关闭按钮切换面板。'},
]
const slides=[
 {id:'s',title:'Spectrum',description:'移动背景与同屏半透明组件。',color:'radial-gradient(at 80% 10%,#fcb470,#7026a9 50%,#221a52)'},
 {id:'m',title:'Mist',description:'拖动滑片，或用带玻璃高亮的选择器定位。',color:'radial-gradient(at 20% 20%,#6bd8b4,#0c6691 40%,#111946)'},
 {id:'n',title:'Night',description:'滚动、键盘、缩放和淡入淡出可一起测试。',color:'radial-gradient(at 90% 30%,#8a7dfa,#4b3894 49%,#181328)'},
]
const layers=[
 {value:'people',label:'人物',items:[{value:'ada',label:'Ada Lovelace',keywords:['programming']},{value:'grace',label:'Grace Hopper',keywords:['compiler']}]},
 {value:'places',label:'地点',items:[{value:'tokyo',label:'Tokyo'},{value:'taipei',label:'Taipei'},{value:'london',label:'London'}]},
 {value:'projects',label:'项目',items:[{value:'atlas',label:'Atlas'},{value:'glacier',label:'Glacier'},{value:'studio',label:'Studio'}],search:async(q:string,signal:AbortSignal)=>{
   if(!await latency(250,signal)||signal.aborted)return [];return q.toLowerCase().startsWith('a')?[{value:'aurora',label:'Aurora · async result'}]:[]
 }},
]
function say(text:string){message.value=text}
const options=computed<GlassMenuEntry[]>(()=>[
 {id:'tools',kind:'label',label:'Workspace'},
 {id:'rename',label:'Rename',shortcut:'⌘R',action:()=>say('Rename')},
 {id:'separator',kind:'separator'},
 {id:'notice',kind:'checkbox',label:'Notifications',checked:alerts.value,change:v=>alerts.value=v},
 {id:'sort',kind:'radio',value:view.value,change:v=>view.value=v,items:tabs.map(t=>({id:t.value,label:t.label}))},
 {id:'move',kind:'sub',label:'Move to…',items:[{id:'inbox',label:'Inbox',action:()=>say('Moved to Inbox')},{id:'archive',label:'Archive',action:()=>say('Archived')}]},
])
function toggleTheme(){setTheme(dark.value?'light':'dark')}
function toggleTempo(){quick.value=!quick.value;setGlassTempo(quick.value?'quick':'default')}
async function publish(){
 if(!await latency(600))return
 say('Published')
 toaster.add({type:'success',title:'Published',description:'Async action completed.'})
}
async function send(){
 if(!await latency(640))return
 say('Slide confirmed')
 toaster.add({type:'success',title:'Message sent'})
}
// Only inspect keyboard focus transfers with live notifications. On a short
// screen the stack can otherwise cover the trigger after Escape or F6.
function revealTrigger(event:FocusEvent){
 const trigger=event.target
 if(!toaster.items.value.length||!(trigger instanceof HTMLElement)||!trigger.matches(':focus-visible')
   ||!matchMedia('(width < 48rem)').matches)return
 const chapter=trigger.closest<HTMLElement>('nav[aria-label="演示章节"]')
 if(!chapter&&!trigger.matches('button[aria-haspopup=dialog]'))return
 requestAnimationFrame(()=>{
  if(document.activeElement!==trigger||!trigger.matches(':focus-visible')||(!chapter&&trigger.getAttribute('aria-expanded')!=='false'))return
  const stack=trigger.ownerDocument.querySelector<HTMLElement>('#liquid-glass-overlays > aside:not([aria-hidden=true])')
  if(!stack)return
  const a=(chapter??trigger).getBoundingClientRect(),b=stack.getBoundingClientRect()
  if(a.left>=b.right||b.left>=a.right||a.top>=b.bottom||b.top>=a.bottom)return
  const below=innerHeight-a.bottom
  stack.dataset.demoDock=below>a.top?'after':'before'
  stack.toggleAttribute('data-demo-chapter-dock',!!chapter)
  stack.style.setProperty('--demo-room',Math.floor(Math.max(a.top,below))+'px')
  // A click moves focus on pointerdown. Keep the pressed target in place
  // through click or cancellation. An explicit keyboard visit gets full space.
  const release=(e:FocusEvent)=>{
   if(e.relatedTarget instanceof Node&&stack.contains(e.relatedTarget))stack.addEventListener('focusout',release,{once:true})
   else{
    delete stack.dataset.demoDock
    stack.removeAttribute('data-demo-chapter-dock')
    stack.style.removeProperty('--demo-room')
   }
  }
  trigger.addEventListener('blur',release,{once:true})
 })
}
function batch(){
 toaster.add({type:'default',title:'Background sync',description:'Drafts were synchronized.'})
 toaster.add({type:'error',title:'Upload needs attention',action:{label:'Retry',run:()=>toaster.add({type:'success',title:'Retry complete'})}})
 toaster.add({type:'success',title:'Layout saved',description:'The stack can be expanded or swiped.'})
}
async function doSweep(){
 // The CSS profile always uses the direct background swap. Don't measure
 // an optical origin or start simulated work a wave cannot consume.
 const control=usesPerformanceGlass()?null:sweepControl.value?.querySelector('button')
 const change=async()=>{if(disposed)return;changing.value=!changing.value;await nextTick()}
 if(!control||!sweepPage({ ...sweepFrom(control,'center'), colors:changing.value?['#1e5584','#11828a','#2aada3','#f9d395']:['#49378a','#9756a8','#e96c85','#f7b778'],work:latency(450),change}))await change()
}
function validate(event:Event){
 // Native validation fires again on every attempt, even when invalid is already true.
 invalid.value=event.type==='invalid'
 if(invalid.value && event.target instanceof HTMLInputElement) event.target.focus()
 say(invalid.value?'Validation failed':'Form valid')
}
onMounted(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 motion.value=!reduced
 syncChapter()
 window.addEventListener('hashchange',syncChapter)
})
onUnmounted(()=>window.removeEventListener('hashchange',syncChapter))
onScopeDispose(()=>{
 disposed=true
 for(const cancel of delays)cancel()
 toaster.clear()
 setGlassTempo('default')
})
</script>
<template>
 <main lang="zh-Hans" class="mx-auto max-w-[1220px] border-x border-border">
  <header class="relative overflow-hidden border-b border-border px-5 pb-12 pt-16 sm:px-12 sm:pb-16">
   <div class="pointer-events-none absolute inset-0 opacity-35 dark:opacity-25" :class="changing?'aurora-alt':'aurora'" aria-hidden="true"/>
   <div class="relative">
    <p class="font-mono text-caption tracking-[.2em] text-neutral-600 dark:text-neutral-300">Vitril</p>
    <h1 class="mt-4 font-display text-[clamp(2.8rem,8vw,6rem)] leading-none break-keep wrap-anywhere max-[11rem]:-mx-2.5">液态<wbr>玻璃<wbr>实验台</h1>
    <p class="mt-4 max-w-[56ch] text-lead text-neutral-600 dark:text-neutral-300">同一套 Vue 组件，从单个按钮到多层弹窗、连续滚动、动态背景和高密度画布。</p>
    <div class="mt-7 flex flex-wrap items-center gap-2">
      <GlassButton size="sm" @click="toggleTheme">{{dark?'切换浅色':'切换深色'}}</GlassButton>
      <GlassButton size="sm" :aria-pressed="motion" @click="motion=!motion">背景动画：{{motion?'开':'关'}}</GlassButton>
      <GlassButton size="sm" :aria-pressed="quick" @click="toggleTempo">节奏：{{quick?'快速':'默认'}}</GlassButton>
      <GlassBadge text="CSS 性能模式" class="ml-2" />
    </div>
   </div>
  </header>
  <nav ref="chapterNav" aria-label="演示章节" @focusin="revealTrigger" class="sticky top-0 z-20 flex flex-wrap justify-center gap-x-5 gap-y-2 border-b border-border bg-background px-4 py-3 text-sm">
   <a v-for="[id,label] in nav" :key="id" :href="'#'+id" :aria-current="section===id?'location':undefined" :class="section===id?'font-semibold text-foreground':'text-muted-foreground'">{{label}}</a>
  </nav>
  <div class="demo-sections space-y-16 p-5 sm:p-10">
   <section id="core" class="demo-lazy scroll-mt-20">
    <h2 class="demo-kicker">01 / 基础组件</h2>
    <div class="demo-grid">
     <GlassCard class="demo-cell">
      <h3>按钮、异步动作和工具栏</h3>
      <div class="mt-4 flex flex-wrap items-center gap-3">
       <GlassButton :action="async()=>{if(await latency())saved=!saved}">{{saved?'Saved':'Save'}}</GlassButton>
       <GlassActionButton label="Publish" pending-label="Publishing…" success-label="Published" :on-action="publish" :reset-after="2400" />
       <GlassBadge text="New" />
      </div>
      <GlassButtonGroup class="demo-toolbar mt-5 max-[20rem]:site-frame" aria-label="Formatting">
        <GlassButtonGroupItem aria-label="Bold" @click="say('Bold')"><strong>B</strong></GlassButtonGroupItem>
        <GlassButtonGroupItem aria-label="Italic" @click="say('Italic')"><i>I</i></GlassButtonGroupItem>
        <GlassButtonGroupSeparator />
        <GlassButtonGroupText>Type</GlassButtonGroupText>
        <GlassButtonGroupItem class="max-[20rem]:col-span-full" reveal="Undo" @click="say('Undo')">↶</GlassButtonGroupItem>
      </GlassButtonGroup>
     </GlassCard>
     <GlassCard class="demo-cell">
      <h3>标签、玻璃卡片与数字滚轮</h3>
      <div class="mt-4 flex flex-wrap items-center gap-3">
       <GlassTabs v-model="view" class="max-[20rem]:site-frame" aria-label="View" :options="tabs" />
       <GlassCounter :value="brightness" follow class="rounded-full border border-border px-3 py-1 font-mono" />
      </div>
      <GlassCard class="mt-5 rounded-[20px] bg-sky-700 p-4 text-white" material="tinted"><strong>着色玻璃</strong><p class="mt-1 text-sm">改变滑块，上面的数字滚轮也会跟着变。</p></GlassCard>
     </GlassCard>
    </div>
   </section>
   <section id="forms" class="demo-lazy scroll-mt-20">
    <h2 class="demo-kicker">02 / 表单和手势</h2>
    <div class="demo-grid">
     <GlassCard class="demo-cell demo-confirm-cell">
       <h3>开关、复选和范围滑块</h3>
       <div class="mt-4 flex flex-wrap gap-x-6 gap-y-4"><Switch v-model="online" label="在线" /><Checkbox v-model="alerts" label="通知" /></div>
       <RangeSlider v-model="brightness" label="亮度" start-icon="sun" class="mt-5" />
       <GlassSlideToConfirm class="mt-6 max-w-sm max-sm:site-frame" label="滑动确认发送" pending-label="正在发送…" success-label="已发送" :reset-after="2200" :on-confirm="send" />
     </GlassCard>
     <GlassCard class="demo-cell focus-within:z-10">
       <h3>输入、搜索和选择</h3>
       <!-- Reserve the error pill’s row before validation if the field is too narrow to share it with Submit. -->
       <form class="@container mt-4 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4" @submit.prevent="validate">
        <GlassInput v-model="title" class="w-full min-w-0" aria-label="项目标题" placeholder="输入项目标题" required pattern=".*\S.*"
          :invalid="invalid" error="项目标题不能为空" @invalid.prevent="validate" @update:model-value="invalid=invalid && !$event.trim()" />
        <div class="flex min-w-0 items-center justify-between gap-3 @max-[15rem]:mt-[calc(.75rem+16px)]">
         <GlassButton size="sm" type="submit" class="shrink-0">验证</GlassButton>
         <!-- The floating reason still auto-dismisses. Keep a visible status
              next to the action; the input's description already announces it. -->
         <span v-if="invalid" aria-hidden="true" class="pointer-events-none min-w-0 text-right text-xs font-semibold text-foreground">标题必填</span>
        </div>
       </form>
       <GlassSearch class="mt-4" :layers="layers" label="联想搜索" placeholder="试试 Ada 或 Tokyo" :layers-after="600" :on-action="item=>say(item.label)" />
       <GlassSelect v-model="role" class="mt-4" label="角色" placeholder="选择角色" :options="roles" />
     </GlassCard>
     <GlassCard class="demo-cell md:col-span-2">
       <h3>日期与时间滚轮</h3>
       <div class="mt-4 overflow-x-auto"><GlassDateReel v-model="date" mode="datetime" :hour-cycle="24" :minute-step="5" locale="zh-Hans" /></div>
       <p class="mt-2 font-mono text-sm text-muted-foreground">{{date}}</p>
     </GlassCard>
    </div>
   </section>
   <section id="layers" class="demo-lazy scroll-mt-20">
    <h2 class="demo-kicker">03 / 浮层与内容</h2>
    <div class="demo-grid">
     <GlassCard class="demo-cell">
       <h3>菜单、子菜单和嵌套弹层</h3>
       <div :key="layerVisit" ref="layerExamples" class="mt-4 flex flex-wrap items-center gap-2" @focusin="revealTrigger">
        <GlassDropdownMenu label="下拉菜单" opening="morph" :items="options" />
        <GlassMenu label="带子菜单" opening="grow" :items="options" />
        <GlassPopover label="Popover">
         <p v-example-popover-focus class="text-sm">里面再放一个原生 Vue 菜单。</p>
         <GlassMenu label="内层菜单" :items="options" />
         <template #close>关闭</template>
        </GlassPopover>
        <GlassDialog v-bind="exampleDialogFocus" v-model:open="opened" trigger="打开对话框" title="复杂弹层" description="可在模态框内打开选择器。也可以按 Esc 返回。">
          <GlassSelect v-model="role" label="对话框内角色" :options="roles" />
          <template #footer="{close}"><GlassButton material="tinted" class="bg-blue-600 text-white" @click="say('Dialog confirmed');close()">保存</GlassButton></template><template #close>取消</template>
        </GlassDialog>
       </div>
     </GlassCard>
     <GlassCard class="demo-cell">
       <h3>折叠面板与堆叠通知</h3>
       <GlassAccordion v-model="accordion" :items="examples" class="mt-4" />
       <GlassButton size="sm" class="mt-4" @click="batch">显示三条通知</GlassButton>
     </GlassCard>
     <GlassCard class="demo-cell demo-gallery md:col-span-2">
       <h3>轮播与页面波纹</h3>
       <GlassCarousel v-model="slide" :slides="slides" slide-size="var(--demo-slide-width,80%)" class="mt-4 max-[20rem]:site-frame" fade bend>
        <template #default="{slide:item}">
         <h4 class="font-display text-[clamp(1.125rem,6.25vw,1.875rem)]">{{item.title}}</h4>
         <p class="mt-2 max-w-[40ch] text-sm">{{item.description}}</p>
        </template>
       </GlassCarousel>
       <div ref="sweepControl" class="mt-5"><GlassButton @click="doSweep">触发全页波纹</GlassButton></div>
     </GlassCard>
    </div>
   </section>
   <DemoStress :motion="motion" @layer="n=>say('Layer '+n)" />
   <footer class="border-t border-border pt-5 text-sm text-muted-foreground">上次操作：<output aria-live="polite">{{message}}</output></footer>
  </div>
  <GlassToaster portal-to="#liquid-glass-overlays" :toaster="toaster" />
 </main>
</template>
<style scoped>
.demo-lazy{content-visibility:auto;contain-intrinsic-size:auto 560px}
/* Narrow screens put the notification stack over the open sheet. Keep it
   beneath the scrim until the keyboard explicitly visits it with F6. */
@media(width < 48rem){
 :global(#app:has(#layers [aria-haspopup][aria-expanded=true]) + #liquid-glass-overlays > aside:not(:focus-within)){
  z-index:39;
 }
 /* Leave the 16px screen inset and an 8px focus gap. Use a single scroll
    area here, even when the notification heading fills the available height. */
 :global(#liquid-glass-overlays > aside[data-demo-dock]:not(:has(:focus-visible))){
  max-height:calc(var(--demo-room) - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - env(keyboard-inset-height,0px))!important;
  overflow-y:auto;
  overscroll-behavior:contain;
 }
 :global(#liquid-glass-overlays > aside[data-demo-dock=after]:not(:has(:focus-visible))){
  top:auto!important;
  bottom:calc(16px + env(safe-area-inset-bottom,0px) + env(keyboard-inset-height,0px));
 }
 :global(#liquid-glass-overlays > aside[data-demo-dock]:not(:has(:focus-visible)) > [data-toast-list]){
  flex:none;
  overflow:visible;
 }
 /* Keep the compact controls outside the text scrollport when a focused
    chapter leaves less space than the complete stack would use. */
 :global(#liquid-glass-overlays > aside[data-demo-chapter-dock]:not([data-listed],:has(:focus-visible)) [data-front] .liquid-toast-content > div){
  max-height:max(0px,calc(var(--demo-room) - 58px - max(1lh,1.5rem) - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - env(keyboard-inset-height,0px)));
  overflow-y:auto;
  touch-action:pan-y;
  overscroll-behavior:contain;
 }
 :global(#liquid-glass-overlays > aside[data-demo-chapter-dock]:not([data-listed],:has(:focus-visible)) [data-front] .liquid-toast-content > span[aria-hidden=true]){
  line-height:1;
 }
}
/* At enlarged type a compact tile can outgrow a short screen. Keep the
   controls visible: reserve the two 16px insets, 26px of tile chrome, the
   8px row gap and one line for the buttons. Only the copy needs to scroll. */
@media(width < 20rem) and (height < 12rem){
 :global(#app:has(#layers) + #liquid-glass-overlays > aside:not([data-listed]) .liquid-toast-head[inert]){
  display:none;
 }
 :global(#app:has(#layers) + #liquid-glass-overlays > aside:not([data-listed],[data-demo-dock]:not(:has(:focus-visible))) [data-front] .liquid-toast-content > div){
  max-height:calc(100dvh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - env(keyboard-inset-height,0px) - 66px - 1lh);
  overflow-y:auto;
  touch-action:pan-y;
  overscroll-behavior:contain;
 }
 /* Keep the scrollport under the finger until the browser commits to
    vertical scrolling. The marker excludes mouse and horizontal drags. */
 :global(#app:has(#layers) + #liquid-glass-overlays > aside:not([data-listed]) [data-front][data-toast-drag-y]){
  transform:none!important;
 }
}
/* Keep a wrapped chapter bar within the 5rem reserved for keyboard
   scrolling. Tighten the gaps, not the text or the link line height. */
@media(width < 13rem){
 main>nav{padding:.25rem .5rem;gap:.25rem .5rem}
}
@media(max-height:10rem){
 main>nav{position:relative}
 main>div>section[id]{scroll-margin-top:0}
}
.demo-kicker{margin-bottom:1rem;font-size:1.3rem;font-weight:650;letter-spacing:-.03em}
.demo-grid{display:grid;gap:1rem}
@media(min-width:768px){.demo-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.demo-cell{min-width:0;padding:1.1rem;border:1px solid color-mix(in srgb,var(--foreground) 8%,transparent)}
.demo-cell h3{font-weight:650;letter-spacing:-.02em}
/* Grow the text, not the gutters and thumb that compete for its space. */
@media(width < 40rem){
 .demo-sections{padding-inline:min(1.25rem,20px)}
 .demo-confirm-cell{padding-inline:min(1.1rem,18px)}
}
/* Reserve the reveal button's row before hover or focus, so the pointer
   never has to chase a wrapping target as its word appears. */
@media(width < 20rem){
 .demo-toolbar{display:grid;grid-template-columns:1fr 1fr auto auto;row-gap:4px;border-radius:20px}
 .demo-toolbar :deep(button){min-height:1.5em}
}
/* Keep the usual neighboring-slide preview until it would crowd out the title. */
@media(width < 20rem){
 .demo-gallery{--demo-slide-width:100%;padding-inline:18px}
 .demo-gallery :deep(article){padding:16px}
}
.aurora,.aurora-alt{background:
 radial-gradient(ellipse at 18% 32%,#62cedd 0,transparent 47%),
 radial-gradient(ellipse at 83% 22%,#e2a3fa 0,transparent 52%),
 radial-gradient(ellipse at 65% 74%,#f3ad87 0,transparent 55%)}
.aurora-alt{filter:hue-rotate(115deg)}
</style>
