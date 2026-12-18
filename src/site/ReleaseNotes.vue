<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useRoute } from 'vue-router'
import releases from '../docs/data/releases.json'
import { UI } from './ui'
import type { Release } from '../docs/content'
const route=useRoute(),locale=computed(()=>route.params.locale==='tr'?'tr':'en')
const filters=['', 'new','improved','fixed','removed'] as const
const filter=shallowRef('')
const all=computed(()=> (releases as Release[]).map(r=>({...r,changes:r.changes.filter(c=>!filter.value||c.kind===filter.value)})).filter(r=>r.changes.length||!filter.value))
</script>
<template>
 <main class="site-frame mx-auto max-w-[1200px] border-x border-border px-6 py-14 sm:px-12">
  <header class="max-w-3xl"><h1 class="font-display text-5xl wrap-anywhere">{{UI[locale].changelog.title}}</h1><p class="mt-4 text-muted-foreground">{{locale==='tr'?'Orijinal projenin sürüm notları. Vue sürümünün uyumluluk ve doğrulama notları ayrıdır.':'Upstream release notes. The Vue port has its own compatibility and verification notes.'}}</p></header>
  <div class="mt-7 flex flex-wrap gap-2">
   <button v-for="k in filters" :key="k" type="button" :aria-pressed="k===filter" class="scroll-mb-1.5 rounded-full border border-border px-3 py-1.5 text-ui aria-pressed:bg-muted aria-pressed:underline decoration-2 underline-offset-[.25em]" @click="filter=k">{{k?UI[locale].changelog.kinds[k]:UI[locale].changelog.all}}</button>
  </div>
  <section v-for="release in all" :id="'v'+release.version" :key="release.version" class="grid gap-3 border-b border-border py-9 md:grid-cols-[11rem_minmax(0,1fr)]">
   <div><h2 class="font-display text-2xl">v{{release.version}}</h2><time :datetime="release.date" class="text-ui text-muted-foreground">{{release.date}}</time></div>
   <ul class="space-y-3"><li v-for="(change,i) in release.changes" :key="i" class="rounded-lg border border-border px-4 py-3">
    <small class="mr-2 font-mono text-caption uppercase text-faint">{{UI[locale].changelog.kinds[change.kind]}}</small><span class="text-body">{{change.text[locale]}}</span>
   </li></ul>
  </section>
 </main>
</template>
