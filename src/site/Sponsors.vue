<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { SPONSOR_URL, TIERS, SPONSORS, BACKERS } from './sponsor-data'
import { UI } from './ui'
const route=useRoute(), locale=computed(()=>route.params.locale==='tr'?'tr':'en')
</script>
<template>
 <main class="site-frame mx-auto max-w-[1200px] border-x border-border px-6 py-14 sm:px-12">
  <h1 class="font-display text-5xl wrap-anywhere">{{UI[locale].sponsors.title}}</h1>
  <p class="mt-4 max-w-2xl text-lead text-muted-foreground">{{locale==='tr'?'Orijinal Liquid Glass UI projesini ve geliştiricisini destekleyin.':'Support the original Liquid Glass UI project and its maintainer.'}}</p>
  <a :href="SPONSOR_URL" class="mt-6 inline-block scroll-mb-1.5 rounded-full border border-border bg-muted px-5 py-2.5 text-sm">{{UI[locale].sponsors.cta}} ↗</a>
  <div class="mt-12 grid gap-4 md:grid-cols-3">
   <div v-for="(tier,i) in TIERS" :key="i" class="rounded-2xl border border-border p-6"><h2 class="text-title font-semibold capitalize">{{UI[locale].sponsors.tiers[tier.id].name}}</h2>
    <a v-for="s in SPONSORS.filter(s=>s.tier===tier.id)" :key="s.name" :href="s.url" class="mt-4 block rounded-lg border border-border p-3" :aria-label="s.name"><component :is="s.logo" class="h-auto w-full" aria-hidden="true" /></a>
    <a v-if="!SPONSORS.some(s=>s.tier===tier.id)" :href="SPONSOR_URL" class="mt-4 inline-block text-body-sm text-muted-foreground">{{UI[locale].sponsors.slot}}</a></div>
  </div>
  <h2 class="mt-12 font-display text-3xl">{{UI[locale].sponsors.backers}}</h2>
  <div class="mt-5 flex flex-wrap gap-3"><span v-for="name in BACKERS" :key="name" class="max-w-full wrap-anywhere rounded-full border border-border px-4 py-2">{{name}}</span></div>
 </main>
</template>
