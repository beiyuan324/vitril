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
  <GlassButton v-if="slug==='button'" :material="variant('tinted')?'tinted':'clear'" :class="[variant('tinted')&&'bg-sky-500 text-white',variant('corner')&&'rounded-xl']"
    :pull="!variant('scrim')" :as-child="variant('link')" :action="async()=>{if(!variant('link')){await wait();saved=!saved}}">
    <RouterLink v-if="variant('link')" to="/demo">Open demo</RouterLink><template v-else>{{saved?'Saved':'Save'}}</template>
  </GlassButton>
  <GlassActionButton v-else-if="slug==='action-button'" label="Publish" pending-label="Publishing…" success-label="Published" :on-action="wait" :reset-after="variant('reset')?1800:0"/>
  <GlassTabs v-else-if="slug==='tabs'" v-model="view" :orientation="variant('vertical')?'vertical':'horizontal'" aria-label="Range" :options="tabs"/>
  <GlassBadge v-else-if="slug==='badge'" :text="variant('product')?'Live':'New'" :tint="variant('tint')?.6:.82" :dot-color="variant('color')?'#ffd28b':undefined"/>
  <GlassSlideToConfirm v-else-if="slug==='slide-to-confirm'" :size="variant('compact')?'sm':'lg'" :mirror="variant('mirror')" label="Slide to confirm" pending-label="Sending…" success-label="Sent" :reset-after="2200" :on-confirm="wait" class="max-w-sm"/>
  <GlassCard v-else-if="slug==='card'" class="w-64 p-5"><h3 class="font-semibold">Glass Card</h3><p class="mt-2 text-sm">Frosted glass with a refracting rim.</p><Switch v-if="variant('widgets')" v-model="enabled" class="mt-3"/></GlassCard>
  <GlassButtonGroup v-else-if="slug==='button-group'" :orientation="variant('vertical')?'vertical':'horizontal'" aria-label="Actions"><GlassButtonGroupItem @click="label='Bold'">Bold</GlassButtonGroupItem><GlassButtonGroupSeparator/><GlassButtonGroupItem @click="label='Italic'">Italic</GlassButtonGroupItem></GlassButtonGroup>
  <GlassSelect v-else-if="slug==='select'" v-model="role" label="Role" placeholder="Pick a role" :options="[{value:'admin',label:'Admin'},{value:'editor',label:'Editor'},{value:'viewer',label:'Viewer'}]"/>
  <GlassMenu v-else-if="slug==='menu'||slug==='dropdown-menu'" label="Actions" :opening="slug==='menu'||variant('stretch')?'grow':'morph'" :items="menu" :side="variant('sides')?'right':'bottom'"/>
  <GlassPopover v-else-if="slug==='popover'" label="Details"><h3 class="text-base font-semibold">Details</h3><p class="text-sm opacity-70">A small surface that opens from its own trigger.</p><template #close>Done</template></GlassPopover>
  <GlassDialog v-else-if="slug==='dialog'" trigger="Open dialog" title="Save your changes?" description="Your changes will be available the next time you open this file." :alert="variant('alert')" :inline="variant('inline')"><template #close>Cancel</template><template v-if="variant('stack')" #footer><GlassDialog trigger="Details" title="Second pane"><template #close>Done</template></GlassDialog></template></GlassDialog>
  <GlassInput v-else-if="slug==='input'" v-model="input" aria-label="Website" placeholder="your-site"><template #start>https://</template><template #end>.com</template></GlassInput>
  <GlassSearch v-else-if="slug==='search'" label="Search" placeholder="Search people and places" :layers="[{value:'people',label:'People',items:[{value:'ada',label:'Ada Lovelace'}]},{value:'places',label:'Places',items:[{value:'tokyo',label:'Tokyo'}]}]" :on-action="x=>{label=x.label}"/>
  <GlassAccordion v-else-if="slug==='accordion'" :variant="variant('tiles')?'tiles':'pills'" :items="[{value:'first',label:'Appearance',description:'The glass holds this content as it opens.'},{value:'second',label:'Notifications',description:'Changes move the surrounding glass.'}]"/>
  <template v-else-if="slug==='toast'"><GlassButton @click="toaster.add({title:'Saved',description:'Your changes are ready.',type:variant('types')?'success':'default'})">Show toast</GlassButton><GlassToaster :toaster="toaster"/></template>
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
