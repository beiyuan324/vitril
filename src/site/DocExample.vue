<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import {
 GlassActionButton, GlassAccordion, GlassBadge, GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassButtonGroupSeparator,
 GlassCard, GlassCarousel, GlassDateReel, GlassDialog, GlassInput, GlassMenu, GlassPopover, GlassSearch, GlassSelect,
 GlassSlideToConfirm, GlassTabs, GlassToaster, Checkbox, RangeSlider, Switch, createToaster, sweepFrom, sweepPage,
} from '../components/liquid-glass'
import type { GlassMenuEntry } from '../components/liquid-glass/GlassMenu.vue'
const props=defineProps<{slug:string;example:string}>()
const view=shallowRef('week'),saved=shallowRef(false),volume=shallowRef(50),enabled=shallowRef(false),checked=shallowRef(true)
const role=shallowRef<string|null>(null), input=shallowRef(''), label=shallowRef(''),turn=shallowRef(false)
const button=shallowRef<HTMLElement>()
const toaster=createToaster()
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
function toastPromise(){
 void toaster.promise(wait,{loading:'Uploading photos…',success:{title:'Photos uploaded',description:'12 photos added to Summer trip'},error:'Upload failed'}).catch(()=>{})
}
const tabs=[{value:'day',label:'Day'},{value:'week',label:'Week'},{value:'month',label:'Month'}]
const wait=()=>new Promise<void>(r=>setTimeout(r,400))
const variant=(part:string)=>props.example.includes(part)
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
 <section class="relative grid min-h-56 place-items-center overflow-hidden rounded-2xl border border-border bg-[var(--stage)] p-6 sm:p-8" :class="turn&&'!bg-violet-200 dark:!bg-violet-950'">
  <div v-if="slug==='button'&&(variant('props')||variant('pull')||variant('scrim'))" :class="['relative isolate flex w-full flex-wrap items-center justify-center gap-3 p-6',variant('scrim')&&'rounded-2xl bg-[linear-gradient(125deg,#132955,#6e2e92,#b6536b)]']">
   <template v-if="variant('props')">
    <GlassButton size="lg">Clear</GlassButton>
    <GlassButton v-for="entry in ['blue','rose','white']" :key="entry" size="lg" material="tinted" :class="entry==='blue'?'bg-blue-600 text-white':entry==='rose'?'bg-rose-600 text-white':'border border-black/15 bg-white text-neutral-900'">{{entry}}</GlassButton>
    <GlassButton v-for="scale in (['sm','md','lg','xl'] as const)" :key="scale" :size="scale" material="tinted" class="bg-emerald-600 text-white">{{scale}}</GlassButton>
    <GlassButton size="lg" icon-position="start"><template #icon>←</template>Back</GlassButton>
    <GlassButton size="lg" :pull="false">No pull</GlassButton>
   </template>
   <template v-else-if="variant('pull')">
    <GlassButton size="lg" :tint=".2" aria-label="Add" class="w-12 px-0!">+</GlassButton>
    <GlassButton size="lg" :tint=".2">Hold and drag</GlassButton>
    <GlassButton size="lg" material="tinted" aria-label="Record" class="w-12 bg-neutral-900 px-0! text-white dark:bg-white dark:text-neutral-900">●</GlassButton>
   </template>
   <template v-else>
    <GlassButton size="lg" :tint=".35">Continue<template #icon>→</template></GlassButton>
    <GlassButton size="lg" :tint=".15" icon-position="start">Play<template #icon>▶</template></GlassButton>
   </template>
  </div>
  <GlassButton v-else-if="slug==='button'" :material="variant('tinted')?'tinted':'clear'" :class="[variant('tinted')&&'bg-sky-500 text-white',variant('corner')&&'rounded-xl']"
    :pull="!variant('scrim')" :as-child="variant('link')" :action="async()=>{if(!variant('link')){await wait();saved=!saved}}">
    <RouterLink v-if="variant('link')" to="/demo">Open demo</RouterLink><template v-else>{{saved?'Saved':'Save'}}</template>
  </GlassButton>
  <GlassActionButton v-else-if="slug==='action-button'" label="Publish" pending-label="Publishing…" success-label="Published" :on-action="wait" :reset-after="variant('reset')?1800:0"/>
  <GlassTabs v-else-if="slug==='tabs'" v-model="view" :orientation="variant('vertical')?'vertical':'horizontal'" aria-label="Range" :options="tabs"/>
  <template v-else-if="slug==='badge'">
   <div v-if="variant('tint')" class="relative flex h-32 w-full max-w-sm overflow-hidden rounded-xl">
    <div v-for="(entry,i) in badgeColors" :key="i" :class="['h-full flex-1',entry.style]" />
    <GlassBadge text="Clear" :tint=".35" :speed=".25" dot-color="#ffd60a" class="absolute left-5 top-5 w-24 bg-black text-white"/>
    <GlassBadge text="Frost" :tint=".75" :speed=".25" dot-color="#ffd60a" class="absolute left-5 bottom-5 w-24 bg-black text-white"/>
   </div>
   <div v-else-if="variant('dock')||variant('colors')||variant('palette')" :class="['flex max-w-full flex-wrap justify-center gap-3',variant('dock')&&'rounded-3xl border border-rail bg-background/70 p-4']">
    <div v-for="item in badgeColors" :key="item.title" :class="['relative flex min-w-16 flex-col items-center gap-2 rounded-xl border border-rail bg-background p-2',variant('palette')&&'p-4']">
     <span v-if="!variant('palette')" :class="['grid size-10 place-items-center rounded-xl text-white',item.style]">{{item.title[0]}}</span>
     <span class="text-xs">{{item.title}}</span>
     <GlassBadge :text="item.note" :dot-color="item.dot" :class="[item.style,!variant('palette')&&'absolute -right-2 -top-2 w-12']"/>
    </div>
   </div>
   <div v-else-if="variant('inline')" class="grid w-full max-w-sm gap-3">
    <div v-for="item in badgeColors.slice(0,3)" :key="item.title" class="flex justify-between rounded-xl border border-rail bg-background px-4 py-3 text-sm">
     <span>{{item.title}}</span><GlassBadge :text="item.note" :class="item.style" :dot-color="item.dot"/>
    </div>
   </div>
   <GlassCard v-else-if="variant('product')" class="relative w-60 p-5">
    <GlassBadge text="New" class="absolute -right-2.5 -top-2.5 bg-rose-600" dot-color="#ffd60a"/>
    <p class="font-semibold">Studio</p><p class="mt-2 text-sm text-muted-foreground">A new space for your work.</p>
   </GlassCard>
   <GlassBadge v-else text="New" />
  </template>
  <GlassSlideToConfirm v-else-if="slug==='slide-to-confirm'" :size="variant('compact')?'sm':'lg'" :mirror="variant('mirror')" label="Slide to confirm" pending-label="Sending…" success-label="Sent" :reset-after="2200" :on-confirm="wait" class="max-w-sm"/>
  <div v-else-if="slug==='card'&&variant('widgets')" class="grid w-full max-w-sm grid-cols-2 gap-3">
   <GlassCard class="flex aspect-square flex-col justify-between p-3 sm:p-4"><h3 class="font-semibold">Connectivity</h3><Switch v-model="widgetOn" label="Wi-Fi"/></GlassCard>
   <GlassCard class="flex aspect-square flex-col justify-between p-3 sm:p-4"><h3 class="font-semibold">Sound</h3><Checkbox v-model="checked" label="Alerts"/></GlassCard>
   <GlassCard class="col-span-2 flex items-center gap-3.5 p-3.5 sm:gap-5 sm:p-5"><RangeSlider v-model="widgetValue" label="Brightness" start-icon="sun" :show-value="false"/></GlassCard>
  </div>
  <GlassCard v-else-if="slug==='card'" class="w-64 p-5"><h3 class="font-semibold">Glass Card</h3><p class="mt-2 text-sm">Frosted glass with a refracting rim.</p></GlassCard>
  <GlassButtonGroup v-else-if="slug==='button-group'" :orientation="variant('vertical')?'vertical':'horizontal'" aria-label="Actions"><GlassButtonGroupItem @click="label='Bold'">Bold</GlassButtonGroupItem><GlassButtonGroupSeparator/><GlassButtonGroupItem @click="label='Italic'">Italic</GlassButtonGroupItem></GlassButtonGroup>
  <GlassSelect v-else-if="slug==='select'" v-model="role" label="Role" placeholder="Pick a role" :options="[{value:'admin',label:'Admin'},{value:'editor',label:'Editor'},{value:'viewer',label:'Viewer'}]"/>
  <GlassMenu v-else-if="slug==='dropdown-menu'&&variant('group')" label="More" opening="morph" :items="menu" over="center">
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
  <GlassDialog v-else-if="slug==='dialog'" trigger="Open dialog" title="Save your changes?" description="Your changes will be available the next time you open this file." :alert="variant('alert')" :inline="variant('inline')"><template #close>Cancel</template><template v-if="variant('stack')" #footer><GlassDialog trigger="Details" title="Second pane"><template #close>Done</template></GlassDialog></template></GlassDialog>
  <GlassInput v-else-if="slug==='input'" v-model="input" aria-label="Website" placeholder="your-site"><template #start>https://</template><template #end>.com</template></GlassInput>
  <GlassSearch v-else-if="slug==='search'" label="Search" placeholder="Search people and places" :layers="[{value:'people',label:'People',items:[{value:'ada',label:'Ada Lovelace'}]},{value:'places',label:'Places',items:[{value:'tokyo',label:'Tokyo'}]}]" :on-action="x=>{label=x.label}"/>
  <div v-else-if="slug==='accordion'&&!variant('tiles')" class="relative isolate flex h-[34rem] w-full max-w-xl items-center justify-center gap-4 px-4 sm:gap-6">
    <div aria-hidden="true" class="pointer-events-none absolute left-1/2 top-1/2 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(15,40px)]">
     <span v-for="i in 195" :key="i" class="size-10 border-l border-t border-black/10 dark:border-white/10" :style="{opacity:pillFade(i-1)}"/>
    </div>
    <GlassAccordion :items="pillars" control-alignment="side" class="max-w-[26rem]" />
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
   <GlassToaster portal-to="#liquid-glass-overlays" :toaster="toaster" :side="variant('types')||variant('custom')?'bottom':'top'" :align="variant('custom')?'center':'end'"/>
  </template>
  <GlassDateReel v-else-if="slug==='date-reel'" default-value="2026-12-14T09:30"/>
  <RangeSlider v-else-if="slug==='slider'" v-model="volume" :color="variant('colors')?'#b355d5':undefined"/>
  <Switch v-else-if="slug==='switch'" v-model="enabled" :color="variant('colors')?'#18ab7d':undefined"/>
  <Checkbox v-else-if="slug==='checkbox'" v-model="checked" :shape="variant('colors')?'circle':'rounded'" :color="variant('colors')?'#e16370':undefined"/>
  <div v-else-if="slug==='sweep'" ref="button"><GlassButton @click="doTurn">Turn page</GlassButton></div>
  <GlassCarousel v-else-if="slug==='carousel'" :slides="[{id:'1',title:'One'},{id:'2',title:'Two'},{id:'3',title:'Three'}]"/>
  <RouterLink v-else to="/demo" class="underline">Open the live Vue demo</RouterLink>
  <span v-if="label" role="status" class="mt-4 text-ui text-muted-foreground">{{label}}</span>
 </section>
</template>
