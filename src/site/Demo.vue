<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import {
 GlassActionButton, GlassAccordion, GlassBadge, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator, GlassButtonGroupText,
 GlassCard, GlassCarousel, GlassCounter, GlassDateReel, GlassDialog, GlassDropdownMenu, GlassInput, GlassMenu, GlassPopover,
 GlassSearch, GlassSelect, GlassSlideToConfirm, GlassTabs, GlassToaster, Checkbox, RangeSlider, Switch, createToaster, sweepFrom, sweepPage,
} from '../components/liquid-glass'
import { softwareRenderer } from '../components/liquid-glass/render-budget'
import type { GlassMenuEntry } from '../components/liquid-glass/GlassMenu.vue'
import { setGlassTempo } from '../components/liquid-glass/engine'
const nav=[['core','基础组件'],['forms','表单和手势'],['layers','浮层和内容'],['stress','渲染压力场景']]
const section=shallowRef('core')
const saved=shallowRef(false), brightness=shallowRef(46), online=shallowRef(true), alerts=shallowRef(true)
const view=shallowRef('week'), role=shallowRef<string|null>('editor'), title=shallowRef('Liquid Glass'), invalid=shallowRef(false)
const date=shallowRef('2026-12-14T09:30'), slide=shallowRef(0), accordion=shallowRef<string>()
const message=shallowRef('就绪'), dark=shallowRef(false), motion=shallowRef(true), dense=shallowRef(false), quick=shallowRef(false)
const webgl=shallowRef<boolean|null>(null)
const scene=shallowRef<HTMLElement>(), scrollBox=shallowRef<HTMLElement>(),sceneVisible=shallowRef(false)
const fullGlass=shallowRef(false), visibleCards=shallowRef<number[]>([]), paintBudgetTight=shallowRef(false)
const cardLimit=computed(()=>paintBudgetTight.value?0:dense.value?2:3)
const activeCards=computed(()=>new Set(visibleCards.value.slice(0,cardLimit.value)))
let sceneObserver:IntersectionObserver|undefined, cardObserver:IntersectionObserver|undefined
const inBox=new Set<number>()
function bindCards(){
 cardObserver?.disconnect()
 inBox.clear()
 visibleCards.value=[]
 const root=scrollBox.value
 if(!root||!sceneVisible.value||fullGlass.value)return
 cardObserver=new IntersectionObserver(entries=>{
   for(const item of entries){
    const i=Number((item.target as HTMLElement).dataset.sceneCard)
    if(item.isIntersecting)inBox.add(i);else inBox.delete(i)
   }
   const next=[...inBox].sort((a,b)=>a-b)
   const current=visibleCards.value
   if(next.length!==current.length||next.some((id,i)=>id!==current[i]))visibleCards.value=next
 },{root,threshold:.65})
 for(const el of root.querySelectorAll('[data-scene-card]'))cardObserver.observe(el)
}
watch([dense,sceneVisible,fullGlass],bindCards,{flush:'post'})
// Probe each new density while visible. A device that keeps up at 8 cards can still fall
// behind at 30. Full glass is always explicit and this probe never changes it.
watch([sceneVisible, motion, fullGlass, dense],([visible,moving,full],_,clean)=>{
 if(!visible||!moving||full||paintBudgetTight.value)return
 let frames=0, slow=0, last=0, raf=0
 const disarm=()=>{cancelAnimationFrame(raf);last=0}
 function onVisibility(){
  disarm()
  if(!document.hidden && frames<24)raf=requestAnimationFrame(sample)
 }
 const sample=(at:number)=>{
   if(document.hidden){last=0;return}
   if(last){
    const dt=at-last
    frames++
    slow += dt>45 ? 1 : 0
   }
   last=at
   if(slow>=3){paintBudgetTight.value=true;document.removeEventListener('visibilitychange',onVisibility);return}
   if(frames<24)raf=requestAnimationFrame(sample)
   else document.removeEventListener('visibilitychange',onVisibility)
 }
 document.addEventListener('visibilitychange',onVisibility)
 onVisibility()
 clean(()=>{disarm();document.removeEventListener('visibilitychange',onVisibility)})
},{flush:'post'})
function cardGlass(n:number){return fullGlass.value || activeCards.value.has(n)}
function buttonGlass(n:number){return fullGlass.value || activeCards.value.has(n)&&n===visibleCards.value[0]}
function cardLive(n:number){return motion.value&&sceneVisible.value&&(fullGlass.value?n<=3:!paintBudgetTight.value&&n===visibleCards.value[0])}

const changing=shallowRef(false), sweepControl=shallowRef<HTMLElement>(), opened=shallowRef(false)
const toaster=createToaster()
const latency=(ms=420)=>new Promise<void>(r=>setTimeout(r,ms))
const tabs=[{value:'day',label:'Day'},{value:'week',label:'Week'},{value:'month',label:'Month'}]
const roles=[{value:'editor',label:'Editor'},{value:'admin',label:'Admin'},{value:'viewer',label:'Viewer'},{value:'archived',label:'Archived',disabled:true}]
const examples=[
 {value:'appearance',label:'外观',description:'带半透明背景、键盘导航和动态高度的内容。'},
 {value:'notifications',label:'通知',description:'切换后，上方和下方的面板让出渲染空间。'},
 {value:'access',label:'访问权限',description:'也可以用上、下、关闭按钮切换面板。'},
]
const slides=[
 {id:'s',title:'Spectrum',description:'移动背景与同屏 WebGL 组件。',color:'radial-gradient(at 80% 10%,#fcb470,#7026a9 50%,#221a52)'},
 {id:'m',title:'Mist',description:'拖动滑片，或用带玻璃高亮的选择器定位。',color:'radial-gradient(at 20% 20%,#6bd8b4,#0c6691 52%,#111946)'},
 {id:'n',title:'Night',description:'滚动、键盘、缩放和淡入淡出可一起测试。',color:'radial-gradient(at 90% 30%,#8a7dfa,#4b3894 49%,#181328)'},
]
const layers=[
 {value:'people',label:'人物',items:[{value:'ada',label:'Ada Lovelace',keywords:['programming']},{value:'grace',label:'Grace Hopper',keywords:['compiler']}]},
 {value:'places',label:'地点',items:[{value:'tokyo',label:'Tokyo'},{value:'taipei',label:'Taipei'},{value:'london',label:'London'}]},
 {value:'projects',label:'项目',items:[{value:'atlas',label:'Atlas'},{value:'glacier',label:'Glacier'},{value:'studio',label:'Studio'}],search:async(q:string,signal:AbortSignal)=>{
   await latency(250); if(signal.aborted)return [];return q.toLowerCase().startsWith('a')?[{value:'aurora',label:'Aurora · async result'}]:[]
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
function toggleTheme(){dark.value=!dark.value;document.documentElement.dataset.theme=dark.value?'dark':'light'}
function toggleTempo(){quick.value=!quick.value;setGlassTempo(quick.value?'quick':'default')}
async function publish(){await latency(600);say('Published');toaster.add({type:'success',title:'Published',description:'Async action completed.'})}
async function send(){await latency(640);say('Slide confirmed');toaster.add({type:'success',title:'Message sent'})}
function batch(){
 toaster.add({type:'default',title:'Background sync',description:'Drafts were synchronized.'})
 toaster.add({type:'error',title:'Upload needs attention',action:{label:'Retry',run:()=>toaster.add({type:'success',title:'Retry complete'})}})
 toaster.add({type:'success',title:'Layout saved',description:'The stack can be expanded or swiped.'})
}
async function doSweep(){
 const control=sweepControl.value?.querySelector('button')
 const change=async()=>{changing.value=!changing.value;await nextTick()}
 if(!control||!sweepPage({ ...sweepFrom(control,'center'), colors:changing.value?['#1e5584','#11828a','#2aada3','#f9d395']:['#49378a','#9756a8','#e96c85','#f7b778'],work:latency(450),change}))await change()
}
function validate(){invalid.value=!title.value.trim();say(invalid.value?'Validation failed':'Form valid')}
const gapCards=computed(()=>Array.from({length:dense.value?30:8},(_,i)=>i+1))
onMounted(()=>{
 dark.value=document.documentElement.dataset.theme==='dark'
 const context=document.createElement('canvas').getContext('webgl2')
 webgl.value=!!context
 if(context){
  if(softwareRenderer(context))paintBudgetTight.value=true
  context.getExtension('WEBGL_lose_context')?.loseContext()
 }else paintBudgetTight.value=true
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 motion.value=!reduced
 if(scene.value){
   sceneObserver=new IntersectionObserver(([entry])=>sceneVisible.value=entry.isIntersecting)
   sceneObserver.observe(scene.value)
 }
})
onScopeDispose(()=>{sceneObserver?.disconnect();cardObserver?.disconnect();toaster.clear();setGlassTempo('default')})
</script>
<template>
 <main lang="zh-Hans" class="mx-auto max-w-[1220px] border-x border-border">
  <header class="relative overflow-hidden border-b border-border px-5 pb-12 pt-16 sm:px-12 sm:pb-16">
   <div class="pointer-events-none absolute inset-0 opacity-35 dark:opacity-25" :class="changing?'aurora-alt':'aurora'" aria-hidden="true"/>
   <div class="relative">
    <p class="font-mono text-caption tracking-[.2em] text-muted-foreground">LIQUID GLASS / VUE</p>
    <h1 class="mt-4 font-display text-[clamp(2.8rem,8vw,6rem)] leading-none">液态玻璃实验台</h1>
    <p class="mt-4 max-w-[56ch] text-lead text-muted-foreground">同一套组件，从单个按钮到多层弹窗、连续滚动、动态背景和高密度画布。</p>
    <div class="mt-7 flex flex-wrap items-center gap-2">
      <GlassButton size="sm" @click="toggleTheme">{{dark?'切换浅色':'切换深色'}}</GlassButton>
      <GlassButton size="sm" :aria-pressed="motion" @click="motion=!motion">背景动画：{{motion?'开':'关'}}</GlassButton>
      <GlassButton size="sm" :aria-pressed="quick" @click="toggleTempo">节奏：{{quick?'快速':'默认'}}</GlassButton>
      <GlassBadge :text="webgl===false?'CSS':'WebGL2'" class="ml-2" />
    </div>
   </div>
  </header>
  <nav aria-label="演示章节" class="sticky top-0 z-20 flex flex-wrap justify-center gap-x-5 gap-y-2 border-b border-border px-4 py-3 text-sm" :class="paintBudgetTight?'bg-background':'bg-background/90 backdrop-blur'">
   <a v-for="[id,label] in nav" :key="id" :href="'#'+id" :aria-current="section===id?'location':undefined" :class="section===id?'font-semibold text-foreground':'text-muted-foreground'" @click="section=id">{{label}}</a>
  </nav>
  <div class="space-y-16 p-5 sm:p-10">
   <section id="core" class="demo-lazy scroll-mt-20">
    <h2 class="demo-kicker">01 / 基础组件</h2>
    <div class="demo-grid">
     <GlassCard class="demo-cell">
      <h3>按钮、异步动作和工具栏</h3>
      <div class="mt-4 flex flex-wrap items-center gap-3">
       <GlassButton :action="async()=>{await latency();saved=!saved}">{{saved?'Saved':'Save'}}</GlassButton>
       <GlassActionButton label="Publish" pending-label="Publishing…" success-label="Published" :on-action="publish" :reset-after="2400" />
       <GlassBadge text="New" />
      </div>
      <GlassButtonGroup class="mt-5" aria-label="Formatting">
        <GlassButtonGroupItem aria-label="Bold" @click="say('Bold')"><strong>B</strong></GlassButtonGroupItem>
        <GlassButtonGroupItem aria-label="Italic" @click="say('Italic')"><i>I</i></GlassButtonGroupItem>
        <GlassButtonGroupSeparator />
        <GlassButtonGroupText>Type</GlassButtonGroupText>
        <GlassButtonGroupItem reveal="Undo" @click="say('Undo')">↶</GlassButtonGroupItem>
      </GlassButtonGroup>
     </GlassCard>
     <GlassCard class="demo-cell">
      <h3>标签、玻璃卡片与数字滚轮</h3>
      <div class="mt-4 flex flex-wrap items-center gap-3">
       <GlassTabs v-model="view" aria-label="View" :options="tabs" />
       <GlassCounter :value="brightness" follow class="rounded-full border border-border px-3 py-1 font-mono" />
      </div>
      <GlassCard class="mt-5 rounded-[20px] bg-sky-500 p-4 text-white" material="tinted"><strong>着色玻璃</strong><p class="mt-1 text-sm">改变滑块，上面的数字滚轮也会跟着变。</p></GlassCard>
     </GlassCard>
    </div>
   </section>
   <section id="forms" class="demo-lazy scroll-mt-20">
    <h2 class="demo-kicker">02 / 表单和手势</h2>
    <div class="demo-grid">
     <GlassCard class="demo-cell">
       <h3>开关、复选和范围滑块</h3>
       <div class="mt-4 flex flex-wrap gap-x-6 gap-y-4"><Switch v-model="online" label="在线" /><Checkbox v-model="alerts" label="通知" /></div>
       <RangeSlider v-model="brightness" label="亮度" start-icon="sun" class="mt-5" />
       <GlassSlideToConfirm class="mt-6 max-w-sm" label="滑动确认发送" pending-label="正在发送…" success-label="已发送" :reset-after="2200" :on-confirm="send" />
     </GlassCard>
     <GlassCard class="demo-cell">
       <h3>输入、搜索和选择</h3>
       <form class="mt-4 grid gap-4" @submit.prevent="validate">
        <GlassInput v-model="title" aria-label="项目标题" placeholder="输入项目标题" :invalid="invalid" error="项目标题不能为空" @update:model-value="invalid=false" />
        <GlassButton size="sm" type="submit" class="justify-self-start">验证</GlassButton>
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
       <div class="mt-4 flex flex-wrap items-center gap-2">
        <GlassDropdownMenu label="下拉菜单" opening="morph" :items="options" />
        <GlassMenu label="带子菜单" opening="grow" :items="options" />
        <GlassPopover label="Popover"><p class="text-sm">里面再放一个原生 Vue 菜单。</p><GlassMenu label="内层菜单" :items="options" /><template #close>关闭</template></GlassPopover>
        <GlassDialog v-model:open="opened" trigger="打开对话框" title="复杂弹层" description="可在模态框内打开选择器。也可以按 Esc 返回。">
          <GlassSelect v-model="role" label="对话框内角色" :options="roles" />
          <template #footer="{close}"><GlassButton material="tinted" class="bg-[#0088ff] text-white" @click="say('Dialog confirmed');close()">保存</GlassButton></template><template #close>取消</template>
        </GlassDialog>
       </div>
     </GlassCard>
     <GlassCard class="demo-cell">
       <h3>折叠面板与堆叠通知</h3>
       <GlassAccordion v-model="accordion" :items="examples" class="mt-4" />
       <GlassButton size="sm" class="mt-4" @click="batch">显示三条通知</GlassButton>
     </GlassCard>
     <GlassCard class="demo-cell md:col-span-2">
       <h3>轮播与页面波纹</h3>
       <GlassCarousel v-model="slide" :slides="slides" class="mt-4" fade bend />
       <div ref="sweepControl" class="mt-5"><GlassButton @click="doSweep">触发全页波纹</GlassButton></div>
     </GlassCard>
    </div>
   </section>
   <section id="stress" class="scroll-mt-20">
    <h2 class="demo-kicker">04 / 渲染压力场景</h2>
    <div class="relative overflow-hidden rounded-[26px] border border-border p-4 sm:p-6" ref="scene" data-showcase-scene :data-performance-tier="fullGlass?'full':paintBudgetTight?'lightweight':'budgeted'">
     <div class="aurora-ribbon pointer-events-none absolute inset-[-25%] opacity-55 dark:opacity-40" :class="motion && sceneVisible && 'aurora-run'" aria-hidden="true" />
     <div class="relative mb-5 flex flex-wrap items-center justify-between gap-3">
       <div><h3 class="font-display text-2xl">动态背景 × 嵌套滚动 × 高密度</h3><p class="mt-1 text-sm text-muted-foreground">流畅模式只给少量可见卡片做实时折射。切到全折射可测试 GPU 上限。</p><p v-if="paintBudgetTight&&!fullGlass" class="mt-1 text-caption text-muted-foreground">当前渲染环境启用了轻量玻璃；仍可切换到全折射。</p></div>
       <div class="flex flex-wrap gap-2">
       <GlassButton :render-glass="fullGlass || !paintBudgetTight" :aria-pressed="dense" @click="dense=!dense">密度：{{dense?'30':'8'}}</GlassButton>
       <GlassButton :render-glass="fullGlass || !paintBudgetTight" :aria-pressed="fullGlass" @click="fullGlass=!fullGlass">{{fullGlass?'全折射':'流畅模式'}}</GlassButton>
       </div>
     </div>
     <div ref="scrollBox" class="relative max-h-[28rem] overflow-auto rounded-[20px] border border-white/35 p-3 overscroll-contain" aria-label="渲染压力滚动区">
       <div class="sticky top-0 z-10 mb-3"><GlassCard :live="motion && sceneVisible && fullGlass" :render-glass="fullGlass" class="rounded-[20px] p-3"><GlassTabs v-model="view" :render-glass="fullGlass || !paintBudgetTight" aria-label="Scene range" :options="tabs" /></GlassCard></div>
       <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
         <GlassCard v-for="n in gapCards" :key="n" :data-scene-card="n" :render-glass="cardGlass(n)" backdrop="[data-showcase-scene]" except="[data-scene-card]" :live="cardLive(n)" :tint=".72" class="min-h-28 rounded-[20px] p-3">
           <p class="font-mono text-caption opacity-70">LAYER / {{String(n).padStart(2,'0')}}</p>
           <GlassButton size="sm" class="mt-3" :render-glass="buttonGlass(n)" :pull="n%2===0" @click="say('Layer '+n)">Layer {{n}}</GlassButton>
         </GlassCard>
       </div>
     </div>
    </div>
   </section>
   <footer class="border-t border-border pt-5 text-sm text-muted-foreground">上次操作：<output aria-live="polite">{{message}}</output></footer>
  </div>
  <GlassToaster portal-to="#liquid-glass-overlays" :toaster="toaster" />
 </main>
</template>
<style scoped>
.demo-lazy{content-visibility:auto;contain-intrinsic-size:auto 560px}
.demo-kicker{margin-bottom:1rem;font-size:1.3rem;font-weight:650;letter-spacing:-.03em}
.demo-grid{display:grid;gap:1rem}
@media(min-width:768px){.demo-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.demo-cell{min-width:0;padding:1.1rem;border:1px solid color-mix(in srgb,var(--foreground) 8%,transparent)}
.demo-cell h3{font-weight:650;letter-spacing:-.02em}
.aurora,.aurora-alt,.aurora-ribbon{background:
 radial-gradient(ellipse at 18% 32%,#62cedd 0,transparent 47%),
 radial-gradient(ellipse at 83% 22%,#e2a3fa 0,transparent 52%),
 radial-gradient(ellipse at 65% 74%,#f3ad87 0,transparent 55%)}
.aurora-alt{filter:hue-rotate(115deg)}
.aurora-run{animation:aurora-drift 9s ease-in-out infinite alternate;will-change:transform}
@keyframes aurora-drift{to{transform:translate3d(9%,-7%,0) rotate(8deg) scale(1.07)}}
@media(prefers-reduced-motion:reduce){.aurora-run{animation:none}}
</style>
