<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { UI } from './ui'

const route=useRoute()
const locale=computed(()=>route.params.locale==='tr'?'tr':'en')
</script>
<template>
 <main class="mx-auto min-h-[54vh] max-w-[1200px] border-x border-border px-4 py-10 [overflow-wrap:anywhere] sm:px-10">
  <p class="font-mono text-sm text-muted-foreground">404</p>
  <h1 class="mt-3 font-display text-5xl">{{UI[locale].notFound.title}}</h1>
  <RouterLink :to="locale==='tr'?'/tr':'/'" class="mt-5 inline-block underline">{{UI[locale].notFound.home}}</RouterLink>
 </main>
</template>
