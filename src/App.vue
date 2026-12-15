<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { UI } from './site/ui'
import SiteBand from './site/SiteBand.vue'
import SiteHeader from './site/SiteHeader.vue'
const route=useRoute()
const locale=computed(()=>route.params.locale==='tr'?'tr':'en')
const home=computed(()=>route.name==='home')
watch(()=>route.name, name=>{
 if(typeof document!=='undefined')document.title=name==='demo'?'Vitril · 交互演示':'Vitril'
},{immediate:true})
const path=(p='')=>(locale.value==='tr'?'/tr':'')+(p||'/')
watch(locale, lang=>{if(typeof document!=='undefined')document.documentElement.lang=lang},{immediate:true})
</script>
<template>
 <div class="flex min-h-dvh flex-col bg-background text-foreground">
  <a href="#content" class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2">{{UI[locale].nav.skip}}</a>
  <SiteBand v-if="home" :locale="locale" />
  <SiteHeader :home="home" />
  <div id="content" class="flex-1"><RouterView /></div>
  <footer class="site-frame mx-auto flex site-rails max-w-[1320px] flex-wrap items-center justify-between gap-4 border border-rail px-5 py-6 text-ui text-muted-foreground">
   <span>Vitril</span>
   <div class="flex flex-wrap gap-4"><RouterLink :to="path('/changelog')">Changelog</RouterLink><RouterLink :to="path('/sponsors')">Sponsors</RouterLink><a href="https://github.com/bilalgursen/liquid-glass">Original source</a></div>
  </footer>
 </div>
</template>
