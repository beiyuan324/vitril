<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { GlassButton, GlassCard, GlassTabs, RangeSlider, Switch, sweepFrom, sweepPage, setGlassTempo, type GlassOptics } from '../components/liquid-glass'
import { usesPerformanceGlass } from '../components/liquid-glass/render-budget'
import DocExample from './DocExample.vue'
import DocCopyButton from './DocCopyButton.vue'
import { COHESION, GLOW, GOOEY, LIGHT, MIRROR, MORPH, MORPH_GLOW, PULL, getGlassEngine, glassTempo } from '../components/liquid-glass/engine'
import { GATHER } from '../components/liquid-glass/glass-gather'
import { SWEEP } from '../components/liquid-glass/glass-sweep'
import { TOAST_ARRIVE, TOAST_LEAVE } from '../components/liquid-glass/toast-motion'
import knobConfig from './lab-knobs.json'
type Knob={target:string;key:string;min:number;max:number;step:number;en:string;tr:string;hintEn:string;hintTr:string}
const sets={COHESION,GLOW,GOOEY,LIGHT,MIRROR,MORPH,MORPH_GLOW,PULL,GATHER,SWEEP,TOAST_ARRIVE,TOAST_LEAVE} as unknown as Record<string,Record<string,unknown>>
const snapshot=Object.fromEntries(Object.entries(sets).map(([key,record])=>[key,{...record}]))
const levels=shallowRef<Record<string,number>>({})
function keyOf(knob:Knob){return knob.target+':'+knob.key}
function reset(){
 for(const [target,initial] of Object.entries(snapshot))Object.assign(sets[target],initial)
 levels.value={}
 getGlassEngine()?.wake()
}
function set(knob:Knob,value:number){
 if(typeof sets[knob.target]?.[knob.key]!=='number')return
 sets[knob.target][knob.key]=value
 levels.value={...levels.value,[keyOf(knob)]:value}
 getGlassEngine()?.wake()
}
const numberOf=(knob:Knob)=>levels.value[keyOf(knob)]??Number(snapshot[knob.target]?.[knob.key]??knob.min)
function copyValues(){
 return JSON.stringify(Object.fromEntries([...new Set(knobs.value.map(n=>n.target))].map(k=>[k,sets[k]])),null,2)
}

const route=useRoute()
const lab=computed(()=>String(route.params.lab))
const tr=computed(()=>route.params.locale==='tr')
const knobs=computed(()=>((knobConfig as Record<string,Knob[]>)[lab.value]??[]).filter(k=>typeof snapshot[k.target]?.[k.key]==='number'))
watch(lab,reset)
const initialTempo=glassTempo()
onScopeDispose(()=>{reset();setGlassTempo(initialTempo)})
const map:Record<string,[string,string]>={ 'search-lab':['search','basic'],'card-lab':['card','widgets'],'dialog-lab':['dialog','stack'],'popover-lab':['popover','basic'],'sweep-lab':['sweep','options'],'menu-lab':['menu','options'],'toast-lab':['toast','types'],'carousel-lab':['carousel','vertical'],'select-lab':['select','basic'],'popup-lab':['dropdown-menu','stretch'],'pull-lab':['button','pull'],'wave-lab':['sweep','options'],'light-lab':['button','tinted'] }
const match=computed(()=>map[lab.value])
const tint=shallowRef(60), blur=shallowRef(3), light=shallowRef(100), mirror=shallowRef(25), saturation=shallowRef(150), refraction=shallowRef(100)
const live=shallowRef(false), tinted=shallowRef(false), tempo=shallowRef<string>(initialTempo)
const performanceMode=usesPerformanceGlass()
const optics=computed<GlassOptics>(()=>({light:light.value/100,mirror:mirror.value/100,saturation:saturation.value/100,refraction:refraction.value/100}))
const title=computed(()=>lab.value.replace(/-lab$/,'').replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())+' lab')
</script>
<template>
 <main class="mx-auto min-h-[70vh] max-w-[1200px] border-x border-border p-3 wrap-anywhere sm:p-12">
   <h1 class="font-display text-5xl">{{title}}</h1>
   <p class="mt-4 text-muted-foreground">Development-only controls for the Vue port. Upstream numeric knobs update the shared renderer models.</p>
   <DocExample v-if="match" :slug="match[0]" :example="match[1]" class="mt-8" :class="match[0]==='search' && 'min-h-[340px]!'" />
   <section v-if="knobs.length" class="mt-6 rounded-2xl border border-border p-5">
     <div class="mb-4 flex flex-wrap items-center gap-2"><h2 class="mr-auto font-display text-2xl">Motion model</h2><GlassButton size="sm" @click="reset">Reset</GlassButton><DocCopyButton :locale="tr?'tr':'en'" :text="copyValues" :label="tr?'Değerleri kopyala':'Copy values'" class="rounded-full border border-border px-3 py-1.5 text-ui" /></div>
     <div class="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
       <label v-for="knob in knobs" :key="keyOf(knob)" class="flex flex-col gap-1" :title="tr?knob.hintTr:knob.hintEn">
         <span class="flex justify-between gap-2 text-ui"><span>{{tr?knob.tr:knob.en}}</span><output class="font-mono text-muted-foreground">{{numberOf(knob)}}</output></span>
         <input type="range" :min="knob.min" :max="knob.max" :step="knob.step" :value="numberOf(knob)" @input="set(knob,Number(($event.target as HTMLInputElement).value))" />
       </label>
     </div>
   </section>
   <div class="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
    <div class="space-y-4 rounded-2xl border border-border p-5">
      <p v-if="performanceMode" class="text-sm text-muted-foreground wrap-anywhere">Performance mode skips optical effects. To adjust them, call <code>setGlassRendering('optical')</code> before mounting with WebGL2 enabled.</p>
      <RangeSlider v-model="tint" :disabled="performanceMode && tinted" label="Tint" />
      <RangeSlider v-model="blur" :disabled="performanceMode" label="Blur" :max="24" />
      <RangeSlider v-model="light" :disabled="performanceMode" label="Light" :max="180" />
      <RangeSlider v-model="mirror" :disabled="performanceMode" label="Mirror" />
      <RangeSlider v-model="refraction" :disabled="performanceMode" label="Refraction" :max="200" />
      <RangeSlider v-model="saturation" :disabled="performanceMode" label="Saturation" :max="240" />
      <Switch v-model="live" label="Animated backdrop" class="mr-3"/>
      <Switch v-model="tinted" label="Tinted material"/>
      <GlassTabs v-model="tempo" aria-label="Motion tempo" :options="[{value:'default',label:'Default'},{value:'quick',label:'Quick'}]" @update:model-value="setGlassTempo($event==='quick'?'quick':'default')"/>
    </div>
    <section class="relative grid min-h-88 min-w-0 grid-cols-1 place-items-center overflow-hidden rounded-2xl border border-border p-2 sm:p-7" data-lab-backdrop>
      <div class="absolute inset-[-20%] bg-[conic-gradient(from_150deg,#81aaf3,#93dacd,#ffd8b6,#e8bcf7,#81aaf3)] opacity-80" :class="live&&'motion-safe:animate-[spin_24s_linear_infinite]'" aria-hidden="true"/>
      <GlassCard :live="live" :optics="optics" :tint="tint/100" :blur="blur" :material="tinted?'tinted':'clear'"
        :class="['w-full min-w-0 max-w-sm p-2 sm:p-7',tinted&&'bg-sky-800 text-white']">
       <div :class="!tinted && 'rounded-xl dark:bg-neutral-950/75 dark:p-3'">
        <h2 class="font-display text-3xl">Refraction</h2><p class="mt-2 text-sm">Tunable glass over multiple contrasting colors.</p>
       </div>
       <GlassButton class="mt-4 h-auto! min-h-10 max-w-full px-2! py-2 whitespace-normal! wrap-anywhere">Press and pull</GlassButton>
      </GlassCard>
    </section>
   </div>
 </main>
</template>
