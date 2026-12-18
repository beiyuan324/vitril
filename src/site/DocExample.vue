<script setup lang="ts">
import { exampleDialogFocus } from './exampleDialogFocus'
import { computed, onMounted, onUnmounted, shallowRef } from 'vue'
import {
 GlassActionButton, GlassAccordion, GlassBadge, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator,
 GlassCard, GlassCarousel, GlassCounter, GlassDateReel, GlassDialog, GlassInput, GlassMenu, GlassPopover, GlassSearch, GlassSelect,
 GlassSlideToConfirm, GlassTabs, GlassToaster, Checkbox, RangeSlider, Switch, createToaster, sweepFrom, sweepPage,
} from '../components/liquid-glass'
import DialogVariantExample from './DialogVariantExample.vue'
import type { GlassMenuEntry } from '../components/liquid-glass/GlassMenu.vue'
const props=defineProps<{slug:string;example:string;bottomToaster?:ReturnType<typeof createToaster>}>()
const view=shallowRef('week'),saved=shallowRef(false),volume=shallowRef(50),enabled=shallowRef(false),checked=shallowRef(true)
const role=shallowRef<string|null>(null), input=shallowRef(''), label=shallowRef(''),turn=shallowRef(false)
const button=shallowRef<HTMLElement>()
const bottom=props.slug==='toast' && (props.example.includes('types')||props.example.includes('custom'))
const toaster=(bottom && props.bottomToaster) || createToaster()
const ownsToaster=!props.bottomToaster || !props.example.includes('custom')
const widgetOn=shallowRef(true),widgetValue=shallowRef(42)
const pillars=[
 {value:'shahada',label:'Shahada',description:'The testimony that there is no god but Allah, and that Muhammad is His messenger.'},
 {value:'salah',label:'Salah',description:'Five prayers a day, at dawn, noon, afternoon, sunset and night, facing the Kaaba.'},
 {value:'zakat',label:'Zakat',description:'One fortieth of the savings held for a year, given to those in need.'},
 {value:'sawm',label:'Sawm',description:'The fast of Ramadan: no food or drink from dawn until sunset, for a month.'},
 {value:'hajj',label:'Hajj',description:'The pilgrimage to Mecca, once in a lifetime for those who are able to make it.'},
]
const pillFade=(i:number)=>Math.min(1,Math.max(0,(1-Math.hypot((i%15-7)/7.5,(Math.floor(i/15)-6)/6.5))/.45))
const badgeColors=[
 {title:'Mail',style:'bg-[#0a84ff]',dot:'#64d2ff',note:'New'},
 {title:'Music',style:'bg-[#ff375f]',dot:'#ffd60a',note:'Live'},
 {title:'Maps',style:'bg-[#30d158]',dot:'#fff',note:'Go'},
 {title:'Studio',style:'bg-[#bf5af2]',dot:'#ff9f0a',note:'Beta'},
]
const gridFade=(i:number)=>Math.min(1,Math.max(0,(1-Math.hypot((i%13-6)/6.5,(Math.floor(i/13)-3)/3.5))/.45))
const toastTypes=[{name:'Success',type:'success'},{name:'Info',type:'info'},{name:'Warning',type:'warning'},{name:'Error',type:'error'}] as const
let toastUploads:Map<number,()=>void>|undefined
function toastPromise(){
 const upload=new Promise<void>(resolve=>{
  const id=window.setTimeout(()=>{toastUploads?.delete(id);resolve()},400)
  toastUploads??=new Map()
  toastUploads.set(id,resolve)
 })
 void toaster.promise(upload,{loading:'Uploading photos…',success:{title:'Photos uploaded',description:'12 photos added to Summer trip'},error:'Upload failed'}).catch(()=>{})
}
const tabs=[{value:'day',label:'Day'},{value:'week',label:'Week'},{value:'month',label:'Month'}]
const distance={day:8.4,week:52.1,month:214,year:2480} as const
const rangeTabs=[...tabs,{value:'year',label:'Year'}]
const layout=shallowRef('grid'),tool=shallowRef('select')
const layouts={
 list:{blocks:4,columns:'grid-cols-1',height:'h-6'},
 grid:{blocks:6,columns:'grid-cols-3',height:'h-14'},
 rows:{blocks:2,columns:'grid-cols-1',height:'h-14'},
} as const
const layoutTabs=[{value:'list',label:'List'},{value:'grid',label:'Grid'},{value:'rows',label:'Rows'}]
const tools={
 select:{label:'Select',tr:'Seç',hint:'Move, align and resize layers',trHint:'Katmanları taşı, hizala, boyutlandır'},
 crop:{label:'Crop',tr:'Kırp',hint:'Trim frame to 16:9 or 4:5',trHint:'Kareyi 16:9 ya da 4:5 olarak kırp'},
 text:{label:'Type',tr:'Yazı',hint:'Add heading or caption text',trHint:'Başlık ya da alt yazı ekle'},
 layers:{label:'Layers',tr:'Katmanlar',hint:'Group, mask and reorder',trHint:'Grupla, maskele, yeniden sırala'},
} as const
const toolTabs=Object.entries(tools).map(([value,entry])=>({value,...entry}))
const layoutState=computed(()=>layouts[layout.value as keyof typeof layouts])
const toolState=computed(()=>tools[tool.value as keyof typeof tools])
const icons:Record<string,string>={
 list:'M8 6h13M8 12h13M8 18h13M3 6h1m-1 6h1m-1 6h1',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 rows:'M3 4h18v6H3zM3 14h18v6H3z',
 select:'m4 3 15 10-7 1-3 7L4 3Z',
 crop:'M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14',
 text:'M4 7V4h16v3m-8-3v16m-4 0h8',
 layers:'m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
}
const board=shallowRef('Spring launch'), boardName=shallowRef<HTMLInputElement>()
const dialogOpen=shallowRef(false)
const time=shallowRef(''),clock=shallowRef<HTMLElement>(),narrow=shallowRef(false)
let narrowQuery:MediaQueryList|undefined, stopClock:(()=>void)|undefined
const syncNarrow=()=>{narrow.value=!!narrowQuery?.matches}
onMounted(()=>{
 // Let the tabs change axis, including their keyboard and drag gestures,
 // when a larger default font leaves too little space for a single row.
 if(props.slug==='input'||['glass-accordion-basic','glass-tabs-basic','glass-tabs-icons'].includes(props.example)){
  narrowQuery=matchMedia(props.slug==='tabs'?'(width < 18rem)':'(width < 28rem)')
  syncNarrow()
  narrowQuery.addEventListener('change',syncNarrow)
 }
 if(clock.value){
  // This example shows minutes, not seconds. Re-read wall time on reveal
  // and at each minute boundary, not while scrolled away or showing code.
  // Construct the locale formatter once at mount, not on the first scroll.
  const formatter=new Intl.DateTimeFormat([], {hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  let visible=false, timer:number|undefined
  const sync=()=>{
   window.clearTimeout(timer)
   if(!visible||document.hidden||!clock.value)return
   const now=new Date()
   time.value=formatter.format(now)
   timer=window.setTimeout(sync,60000-(now.getTime()%60000))
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()})
  observer.observe(clock.value)
  document.addEventListener('visibilitychange',sync)
  stopClock=()=>{
   observer.disconnect()
   document.removeEventListener('visibilitychange',sync)
   window.clearTimeout(timer)
  }
 }
})
onUnmounted(()=>{
 narrowQuery?.removeEventListener('change',syncNarrow)
 stopClock?.()
 // 底部队列随类型示例卸载，先清理通知再结束模拟上传。
 if(ownsToaster)toaster.clear()
 for(const [id,finish] of toastUploads??[]){window.clearTimeout(id);finish()}
 toastUploads?.clear()
})
function focusBoard(e:Event){
 const field=boardName.value
 if(!field)return
 e.preventDefault()
 field.focus({preventScroll:true})
 field.select()
}
function renameBoard(){
 if(!boardName.value)return
 board.value=boardName.value.value.trim()
 dialogOpen.value=false
}
const wait=()=>new Promise<void>(r=>setTimeout(r,400))
const waitForSend=()=>new Promise<void>(r=>setTimeout(r,1400))
const variant=(part:string)=>props.example.includes(part)
const menuSides=['top','right','bottom','left'] as const
const menu=computed<GlassMenuEntry[]>(()=>[
 {id:'edit',label:'Edit',shortcut:'⌘E',action:()=>label.value='Edit'},
 {id:'duplicate',label:'Duplicate',shortcut:'⌘D',action:()=>label.value='Duplicate'},
 {id:'divider',kind:'separator'},
 {id:'show',kind:'checkbox',label:'Show details',checked:enabled.value,change:(v)=>enabled.value=v},
 {id:'move',kind:'sub',label:'Move to…',items:[{id:'archive',label:'Archive',action:()=>label.value='Moved to archive'}]},
])
function doTurn(){
 const host=button.value?.querySelector('button'),change=()=>{turn.value=!turn.value}
 if(!host||!sweepPage({...sweepFrom(host,variant('options')?'left':'center'),work:wait(),change}))change()
}
</script>
<template>
 <!-- Bound the grid track itself: max-w-full cannot constrain controls inside an intrinsic auto column. -->
 <section class="bg-stage relative grid min-h-56 grid-cols-1 place-items-center overflow-hidden rounded-2xl border border-border bg-[var(--stage)] px-3 py-6 min-[28rem]:px-6 sm:p-8" :class="turn&&'!bg-violet-200 dark:!bg-violet-950'">
  <div v-if="slug==='button'&&(variant('props')||variant('pull')||variant('scrim'))" :class="['relative isolate flex w-full flex-wrap items-center justify-center gap-3 p-6',variant('scrim')&&'rounded-2xl bg-[linear-gradient(125deg,#132955,#6e2e92,#b6536b)]']">
   <template v-if="variant('props')">
    <GlassButton size="lg">Clear</GlassButton>
    <GlassButton v-for="entry in ['blue','rose','white']" :key="entry" size="lg" material="tinted" :class="entry==='blue'?'bg-blue-600 text-white':entry==='rose'?'bg-rose-600 text-white':'border border-black/15 bg-white text-neutral-900'">{{entry}}</GlassButton>
    <GlassButton v-for="scale in (['sm','md','lg','xl'] as const)" :key="scale" :size="scale" material="tinted" class="bg-emerald-700 text-white">{{scale}}</GlassButton>
    <GlassButton size="lg" icon-position="start"><template #icon>←</template>Back</GlassButton>
    <GlassButton size="lg" :pull="false">No pull</GlassButton>
   </template>
   <template v-else-if="variant('pull')">
    <GlassButton size="lg" :tint=".2" aria-label="Add" class="w-12 px-0!">+</GlassButton>
    <GlassButton size="lg" :tint=".2">Hold and drag</GlassButton>
    <GlassButton size="lg" material="tinted" aria-label="Record" class="w-12 bg-neutral-900 px-0! text-white dark:bg-white dark:text-neutral-900">●</GlassButton>
   </template>
   <template v-else>
    <GlassButton size="lg" :tint=".55">Continue<template #icon><span aria-hidden="true">→</span></template></GlassButton>
    <GlassButton size="lg" :tint=".45" icon-position="start">Play<template #icon><svg aria-hidden="true" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2 L14 8 L4 14 Z"/></svg></template></GlassButton>
   </template>
  </div>
  <GlassButton v-else-if="slug==='button'" :material="variant('tinted')?'tinted':'clear'" :class="[variant('tinted')&&'bg-sky-700 text-white',variant('corner')&&'rounded-xl']"
    :pull="!variant('scrim')" :as-child="variant('link')" :action="async()=>{if(!variant('link')){await wait();saved=!saved}}">
    <RouterLink v-if="variant('link')" :to="{name:'docs',params:{locale:$route.params.locale,slug:''}}">Open docs</RouterLink><template v-else>{{saved?'Saved':'Save'}}</template>
  </GlassButton>
  <GlassActionButton v-else-if="slug==='action-button'" label="Publish" pending-label="Publishing…" success-label="Published" :on-action="wait" :reset-after="variant('reset')?1800:0"/>
  <div v-else-if="example==='glass-tabs-basic'" class="@container flex w-full flex-col items-center gap-8">
   <div class="max-w-full text-center">
    <p class="text-[min(3.75rem,35cqi)] leading-none font-semibold tracking-tight text-neutral-900 tabular-nums dark:text-white">
     <GlassCounter :value="distance[view as keyof typeof distance]" locales="en-US"/><span class="ml-1.5 text-2xl font-medium text-neutral-500">km</span>
    </p>
    <p class="mt-2 text-sm text-neutral-600 dark:text-neutral-400">Distance this {{view}}</p>
   </div>
   <GlassTabs v-model="view" aria-label="Range" size="lg" :orientation="narrow?'vertical':'horizontal'" class="max-[25rem]:[&_button]:px-2!" :options="rangeTabs"/>
  </div>
  <div v-else-if="example==='glass-tabs-icons'" class="flex max-w-full flex-col items-center gap-8">
   <div aria-hidden="true" class="grid h-[120px] w-72 max-w-full content-start gap-2" :class="layoutState.columns">
    <span v-for="i in layoutState.blocks" :key="i" class="rounded-lg bg-black/10 dark:bg-white/10" :class="layoutState.height"/>
   </div>
   <GlassTabs v-model="layout" aria-label="Layout" size="lg" :orientation="narrow?'vertical':'horizontal'" class="max-[25rem]:[&_button]:px-2!" :options="layoutTabs">
    <template #option="{option}"><span class="flex items-center gap-1.5"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path :d="icons[option.value]"/></svg>{{option.label}}</span></template>
   </GlassTabs>
  </div>
  <div v-else-if="example==='glass-tabs-vertical'" class="flex max-w-full flex-col items-center gap-3 min-[28rem]:flex-row sm:gap-8">
   <GlassTabs v-model="tool" aria-label="Tools" orientation="vertical" size="lg" :options="toolTabs">
    <template #option="{option}"><span class="flex items-center gap-1.5">
     <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path :d="icons[option.value]"/></svg>
     <span class="[&:lang(tr)]:hidden">{{option.label}}</span>
     <span class="hidden [&:lang(tr)]:inline">{{tools[option.value as keyof typeof tools].tr}}</span>
    </span></template>
   </GlassTabs>
   <div class="w-44 rounded-2xl bg-black/[0.04] p-4 dark:bg-white/[0.06]">
    <p class="text-sm font-semibold text-neutral-900 dark:text-white"><span class="[&:lang(tr)]:hidden">{{toolState.label}}</span><span class="hidden [&:lang(tr)]:inline">{{toolState.tr}}</span></p>
    <p class="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400"><span class="[&:lang(tr)]:hidden">{{toolState.hint}}</span><span class="hidden [&:lang(tr)]:inline">{{toolState.trHint}}</span></p>
   </div>
  </div>
  <GlassTabs v-else-if="slug==='tabs'" v-model="view" aria-label="Range" :options="tabs"/>
  <template v-else-if="slug==='badge'">
   <div v-if="variant('tint')" class="relative flex h-32 w-full max-w-sm overflow-hidden rounded-xl">
    <div v-for="(entry,i) in badgeColors" :key="i" :class="['h-full flex-1',entry.style]" />
    <GlassBadge text="Clear" :tint=".35" :speed=".25" dot-color="#ffd60a" class="absolute left-5 top-5 w-24 bg-black text-white"/>
    <GlassBadge text="Frost" :tint=".75" :speed=".25" dot-color="#ffd60a" class="absolute left-5 bottom-5 w-24 bg-black text-white"/>
   </div>
   <div v-else-if="variant('dock')||variant('colors')||variant('palette')" :class="['flex max-w-full flex-wrap justify-center gap-3',variant('dock')&&'rounded-3xl border border-rail bg-background/70 p-4']">
    <div v-for="item in badgeColors" :key="item.title" :class="['relative flex min-w-16 flex-col items-center gap-2 rounded-xl border border-rail bg-background p-2',variant('palette')&&'p-4']">
     <!-- Scale the initial's tile with type, not the capped site gutters. Let the corner badge fit its word. -->
     <span v-if="!variant('palette')" :class="['grid size-[max(40px,2.25rem)] place-items-center rounded-xl text-neutral-950',item.style]">{{item.title[0]}}</span>
     <span class="text-xs">{{item.title}}</span>
     <GlassBadge :text="item.note" :dot-color="item.dot" :class="[item.style,'text-neutral-950',!variant('palette')&&'absolute -right-2 -top-[min(.5rem,12px)]']"/>
    </div>
   </div>
   <div v-else-if="variant('inline')" class="grid w-full max-w-sm gap-3">
    <div v-for="item in badgeColors.slice(0,3)" :key="item.title" class="flex justify-between rounded-xl border border-rail bg-background px-4 py-3 text-sm">
     <span>{{item.title}}</span><GlassBadge :text="item.note" class="text-neutral-950" :class="item.style" :dot-color="item.dot"/>
    </div>
   </div>
   <GlassCard v-else-if="variant('product')" class="relative w-60 max-w-full p-5">
    <GlassBadge text="New" class="absolute -right-2.5 -top-2.5 bg-rose-600" dot-color="#ffd60a"/>
    <p class="font-semibold">Studio</p><p class="mt-2 text-sm text-muted-foreground">A new space for your work.</p>
   </GlassCard>
   <GlassBadge v-else text="New" />
  </template>
  <div v-else-if="example==='glass-slide-to-confirm-mirror'" class="@container w-full max-w-2xl">
   <div class="flex flex-col items-center gap-8 @lg:flex-row @lg:justify-between">
    <div class="flex flex-col items-center @lg:items-start">
     <p class="flex items-center gap-2 text-lg text-neutral-600 dark:text-neutral-400">
      <svg aria-hidden="true" class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="13" r="7.5"/><path d="M12 8.5v5l3 1.5M5 3 2 6m17-3 3 3M6.5 19l-2 2m13-2 2 2"/></svg>
      <span><span class="font-light">Time to</span> <span class="font-display">wake up</span></span>
     </p>
     <p ref="clock" class="mt-1 text-[min(4.5rem,34cqi)] leading-none font-semibold tracking-tight text-neutral-900 tabular-nums dark:text-white" :class="!time&&'invisible'">{{time||'00:00'}}</p>
    </div>
    <div class="flex w-full max-w-72 flex-col gap-3">
     <button type="button" class="h-24 w-full cursor-pointer rounded-full bg-orange-500 text-xl font-semibold text-orange-950 transition-transform duration-150 outline-none focus-visible:ring-2 focus-visible:ring-orange-700 focus-visible:ring-offset-2 focus-visible:ring-offset-stage dark:focus-visible:ring-orange-400 motion-safe:active:scale-[0.97]">Snooze</button>
     <GlassSlideToConfirm size="xl" class="site-slide-label max-[23rem]:text-base!" :fill="false" mirror label="Slide to stop" success-label="Stopped" :reset-after="2600" :on-confirm="()=>{}" fill-class-name="bg-neutral-900 text-white dark:bg-white dark:text-neutral-900">
      <template #icon><span class="size-7 rounded-md bg-current"/></template>
     </GlassSlideToConfirm>
    </div>
   </div>
  </div>
  <GlassSlideToConfirm v-else-if="slug==='slide-to-confirm'" size="xl" label="Send" pending-label="Sending" success-label="Sent" :reset-after="2600" :on-confirm="waitForSend" class="max-w-64"/>
  <div v-else-if="slug==='card'&&variant('widgets')" class="grid w-full max-w-sm grid-cols-1 gap-3 min-[24rem]:grid-cols-2">
   <GlassCard class="flex flex-col justify-between gap-3 p-3 min-[24rem]:aspect-square sm:p-4"><h3 class="font-semibold">Connectivity</h3><Switch v-model="widgetOn" label="Wi-Fi"/></GlassCard>
   <GlassCard class="flex flex-col justify-between gap-3 p-3 min-[24rem]:aspect-square sm:p-4"><h3 class="font-semibold">Sound</h3><Checkbox v-model="checked" label="Alerts"/></GlassCard>
   <GlassCard class="col-span-full flex items-center gap-3.5 p-3.5 sm:gap-5 sm:p-5"><RangeSlider v-model="widgetValue" label="Brightness" start-icon="sun" :show-value="false"/></GlassCard>
  </div>
  <GlassCard v-else-if="slug==='card'" class="w-64 max-w-full p-5"><h3 class="font-semibold">Glass Card</h3><p class="mt-2 text-sm">Frosted glass with a refracting rim.</p></GlassCard>
  <GlassButtonGroup v-else-if="slug==='button-group'&&!variant('split')" :orientation="variant('vertical')?'vertical':'horizontal'" aria-label="Actions"><GlassButtonGroupItem @click="label='Bold'">Bold</GlassButtonGroupItem><GlassButtonGroupSeparator/><GlassButtonGroupItem @click="label='Italic'">Italic</GlassButtonGroupItem></GlassButtonGroup>
  <GlassSelect v-else-if="slug==='select'" v-model="role" label="Role" placeholder="Pick a role" :options="[{value:'admin',label:'Admin'},{value:'editor',label:'Editor'},{value:'viewer',label:'Viewer'}]"/>
  <div v-else-if="example==='glass-menu-sides'" class="flex flex-wrap justify-center gap-3">
   <GlassMenu v-for="side in menuSides" :key="side" :label="side" :items="menu" :side="side" />
  </div>
  <GlassMenu v-else-if="example==='glass-button-group-split'||(slug==='menu'&&example==='glass-button-group-basic')||(slug==='dropdown-menu'&&variant('group'))" label="More" :opening="slug==='menu'?'grow':'morph'" :items="menu">
   <template #anchor="{trigger}">
    <GlassButtonGroup aria-label="Message actions">
     <GlassButtonGroupItem @click="label='Archive'">Archive</GlassButtonGroupItem>
     <GlassButtonGroupSeparator />
     <component :is="trigger" as-child><GlassButtonGroupItem aria-label="More">⋯</GlassButtonGroupItem></component>
    </GlassButtonGroup>
   </template>
  </GlassMenu>
  <GlassMenu v-else-if="slug==='menu'||slug==='dropdown-menu'" label="Actions" :opening="slug==='menu'?'grow':variant('stretch')?'stretch':'morph'" :items="menu" :side="variant('sides')?'right':'bottom'"/>
  <GlassPopover v-else-if="slug==='popover'" label="Details"><h3 class="text-base font-semibold">Details</h3><p class="text-sm opacity-70">A small surface that opens from its own trigger.</p><template #close>Done</template></GlassPopover>
  <div v-else-if="example==='glass-dialog-basic'" class="relative isolate flex h-[22rem] w-full max-w-xl items-center justify-center">
   <div aria-hidden="true" class="pointer-events-none absolute left-1/2 top-1/2 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(13,40px)]">
    <span v-for="i in 91" :key="i" class="size-10 border-l border-t border-black/10 dark:border-white/10" :style="{opacity:gridFade(i-1)}"/>
   </div>
   <GlassDialog v-bind="exampleDialogFocus" v-model:open="dialogOpen" :trigger="board" trigger-size="lg" title="Rename Board" description="Everyone on the team will see the new name." @open-auto-focus="focusBoard">
    <template #trigger-icon><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 6 18 11M4 20l4.5-1 11-11a2.8 2.8 0 0 0-4-4l-11 11L4 20Z"/></svg></template>
    <form class="flex flex-col gap-4" @submit.prevent="renameBoard">
     <input ref="boardName" name="name" aria-label="Board name" :value="board" required pattern=".*\S.*" title="Enter a board name" autocomplete="off" class="-mx-2 h-12 scroll-ms-1 rounded-full bg-current/8 px-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"/>
     <div class="flex flex-wrap justify-end gap-2.5">
      <button type="button" class="h-12 cursor-pointer rounded-full bg-current/10 px-5 font-semibold" @click="dialogOpen=false">Cancel</button>
      <button type="submit" class="h-12 cursor-pointer rounded-full bg-neutral-900 px-5 font-semibold text-white dark:bg-white dark:text-neutral-900">Save</button>
     </div>
    </form>
   </GlassDialog>
  </div>
  <DialogVariantExample v-else-if="slug==='dialog'" :example="example" />
  <div v-else-if="slug==='input'" class="w-72 max-w-full">
   <p v-if="narrow" class="mb-2 text-sm wrap-anywhere">https://<strong>your-site</strong>.com</p>
   <GlassInput v-model="input" class="w-full" aria-label="Website" placeholder="your-site"><template v-if="!narrow" #start>https://</template><template v-if="!narrow" #end>.com</template></GlassInput>
  </div>
  <GlassSearch v-else-if="slug==='search'" class="h-auto! [&>[data-glass-host]]:relative!" label="Search" placeholder="People or places" :layers="[{value:'people',label:'People',items:[{value:'ada',label:'Ada Lovelace'}]},{value:'places',label:'Places',items:[{value:'tokyo',label:'Tokyo'}]}]" :on-action="x=>{label=x.label}">
   <template #icon="{layer}">
    <svg aria-hidden="true" class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
     <g v-if="layer.value==='people'"><circle cx="12" cy="7" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></g>
     <g v-else><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></g>
    </svg>
   </template>
  </GlassSearch>
  <div v-else-if="slug==='accordion'&&!variant('tiles')" class="relative isolate flex min-h-[34rem] w-full max-w-xl items-center justify-center gap-4 min-[28rem]:px-4 sm:gap-6">
    <div aria-hidden="true" class="pointer-events-none absolute left-1/2 top-1/2 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(15,40px)]">
     <span v-for="i in 195" :key="i" class="size-10 border-l border-t border-black/10 dark:border-white/10" :style="{opacity:pillFade(i-1)}"/>
    </div>
    <GlassAccordion :items="pillars" :control-alignment="narrow?'after':'side'" class="max-w-[26rem]" />
  </div>
  <GlassAccordion v-else-if="slug==='accordion'" variant="tiles" :items="[{value:'first',label:'Appearance',description:'The glass holds this content as it opens.'},{value:'second',label:'Notifications',description:'Changes move the surrounding glass.'}]"/>
  <template v-else-if="slug==='toast'">
   <div class="relative isolate flex min-h-56 w-full flex-wrap items-center justify-center gap-3">
    <div aria-hidden="true" class="pointer-events-none absolute left-1/2 top-1/2 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(13,30px)]">
     <span v-for="i in 91" :key="i" class="size-[30px] border-l border-t border-black/10 dark:border-white/10" :style="{opacity:gridFade(i-1)}"/>
    </div>
    <template v-if="variant('types')">
     <GlassButton v-for="entry in toastTypes" :key="entry.type" @click="toaster.add({title:entry.name,type:entry.type})">{{entry.name}}</GlassButton>
     <GlassButton @click="toastPromise">Promise</GlassButton>
    </template>
    <GlassButton v-else-if="variant('custom')" @click="toaster('New message',{description:'A new message from the design team.',action:{label:'Reply',onAction:()=>label='Replying to the design team'}})">New message</GlassButton>
    <GlassButton v-else size="lg" @click="toaster('Changes saved',{description:'Your changes are ready.'})">Notify</GlassButton>
   </div>
   <GlassToaster v-if="ownsToaster" portal-to="#liquid-glass-overlays" :toaster="toaster" :side="bottom?'bottom':'top'" :align="bottom?'center':'end'"/>
  </template>
  <GlassDateReel v-else-if="slug==='date-reel'" default-value="2026-12-14T09:30"/>
  <RangeSlider v-else-if="slug==='slider'" v-model="volume" :color="variant('colors')?'#b355d5':undefined"/>
  <Switch v-else-if="slug==='switch'" v-model="enabled" :color="variant('colors')?'#18ab7d':undefined"/>
  <Checkbox v-else-if="slug==='checkbox'" v-model="checked" :shape="variant('colors')?'circle':'rounded'" :color="variant('colors')?'#e16370':undefined"/>
  <div v-else-if="slug==='sweep'" ref="button" class="flex flex-col items-center gap-3 text-center">
   <GlassButton @click="doTurn">{{turn?'Turn back':'Turn page'}}</GlassButton>
   <p class="max-w-xs text-sm">Performance mode switches pages instantly. For the wave effect, call <code class="wrap-anywhere">setGlassRendering('optical')</code> before mounting with WebGL2 enabled.</p>
  </div>
  <GlassCarousel v-else-if="slug==='carousel'" :orientation="variant('vertical')?'vertical':'horizontal'" :slides="[{id:'1',title:'One'},{id:'2',title:'Two'},{id:'3',title:'Three'}]"/>
  <span v-if="label" role="status" class="mt-4 text-ui text-muted-foreground">{{label}}</span>
 </section>
</template>
