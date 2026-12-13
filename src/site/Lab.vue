<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import { GlassButton, GlassCard, GlassTabs, RangeSlider, Switch, sweepFrom, sweepPage, setGlassTempo, type GlassOptics } from '../components/liquid-glass'
import DocExample from './DocExample.vue'
const route=useRoute()
const lab=computed(()=>String(route.params.lab))
const map:Record<string,[string,string]>={ 'search-lab':['search','basic'],'card-lab':['card','widgets'],'dialog-lab':['dialog','stack'],'popover-lab':['popover','basic'],'sweep-lab':['sweep','options'],'menu-lab':['menu','options'],'toast-lab':['toast','types'],'carousel-lab':['carousel','vertical'],'select-lab':['select','basic'],'popup-lab':['dropdown-menu','stretch'],'pull-lab':['button','pull'],'wave-lab':['sweep','options'],'light-lab':['button','tinted'] }
const match=computed(()=>map[lab.value])
const tint=shallowRef(60), blur=shallowRef(3), light=shallowRef(100), mirror=shallowRef(25), saturation=shallowRef(150), refraction=shallowRef(100)
const live=shallowRef(false), tinted=shallowRef(false), tempo=shallowRef('default')
const optics=computed<GlassOptics>(()=>({light:light.value/100,mirror:mirror.value/100,saturation:saturation.value/100,refraction:refraction.value/100}))
const title=computed(()=>lab.value.replace(/-lab$/,'').replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())+' lab')
</script>
<template>
 <main class="mx-auto min-h-[70vh] max-w-[1200px] border-x border-border p-6 sm:p-12">
   <h1 class="font-display text-5xl">{{title}}</h1>
   <p class="mt-4 text-muted-foreground">Interactive Vue counterpart of the upstream lab. Full tuning and motion parity is tracked separately.</p>
   <DocExample v-if="match" :slug="match[0]" :example="match[1]" class="mt-8" />
   <div class="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
    <div class="space-y-4 rounded-2xl border border-border p-5">
      <RangeSlider v-model="tint" label="Tint" />
      <RangeSlider v-model="blur" label="Blur" :max="24" />
      <RangeSlider v-model="light" label="Light" :max="180" />
      <RangeSlider v-model="mirror" label="Mirror" />
      <RangeSlider v-model="refraction" label="Refraction" :max="200" />
      <RangeSlider v-model="saturation" label="Saturation" :max="240" />
      <Switch v-model="live" label="Animated backdrop" class="mr-3"/>
      <Switch v-model="tinted" label="Tinted material"/>
      <GlassTabs v-model="tempo" aria-label="Motion tempo" :options="[{value:'default',label:'Default'},{value:'quick',label:'Quick'}]" @update:model-value="setGlassTempo($event==='quick'?'quick':'default')"/>
    </div>
    <section class="relative grid min-h-88 place-items-center overflow-hidden rounded-2xl border border-border px-7" data-lab-backdrop>
      <div class="absolute inset-[-20%] bg-[conic-gradient(from_150deg,#81aaf3,#93dacd,#ffd8b6,#e8bcf7,#81aaf3)] opacity-80" :class="live&&'motion-safe:animate-[spin_24s_linear_infinite]'" aria-hidden="true"/>
      <GlassCard :live="live" :optics="optics" :tint="tint/100" :blur="blur" :material="tinted?'tinted':'clear'"
        :class="['w-full max-w-sm p-7',tinted&&'bg-sky-500 text-white']">
       <h2 class="font-display text-3xl">Refraction</h2><p class="mt-2 text-sm">Tunable glass over multiple contrasting colors.</p><GlassButton class="mt-4">Press and pull</GlassButton>
      </GlassCard>
    </section>
   </div>
 </main>
</template>
