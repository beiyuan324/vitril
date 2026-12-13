<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CATALOG from '../docs/data/catalog.json'
const FRAMEWORKS = ['React','Vue','Svelte','Solid','Angular'].map(name=>({id:name.toLowerCase(),name}))
import { UI } from './ui'
import { ENTERED_KEY } from './i18n'
import { LANDING_TURN } from './landing-turn'
import { SWEEP, pullPage, sweepFrom, sweepPage } from '../components/liquid-glass/glass-sweep'
import GlassSlideToConfirm from '../components/liquid-glass/GlassSlideToConfirm'
const route = useRoute(), router = useRouter()
const locale = computed(() => route.params.locale === 'tr' ? 'tr' : 'en')
const t = computed(() => UI[locale.value])
const root = shallowRef<HTMLDivElement>()
const docs = computed(() => ({ name: 'docs', params: { locale: route.params.locale || '' } }))
let stop: undefined | (() => void), timer = 0
const first = (delay: number, rise?: string) => ({ '--d': `${delay}s`, ...(rise ? {'--rise': rise} : {}) })
onMounted(() => {
  const pill = root.value?.querySelector('[role="slider"]')
  if (pill) stop = pullPage(pill, LANDING_TURN.from) ?? undefined
  try { if(sessionStorage.getItem(ENTERED_KEY))document.documentElement.setAttribute('data-entered','') } catch {}
  timer = window.setTimeout(() => {
    document.documentElement.setAttribute('data-entered','')
    try { sessionStorage.setItem(ENTERED_KEY,'1') } catch {}
  }, 2800)
})
onScopeDispose(() => { stop?.(); if (timer) window.clearTimeout(timer) })
async function openDocs() {
  const pill = root.value?.querySelector('[role="slider"]')
  if (pill) {
    const work = new Promise((resolve) => setTimeout(resolve, SWEEP.gather))
    if (sweepPage({ ...sweepFrom(pill, LANDING_TURN.from), under: null, colors: LANDING_TURN.colors, tune: LANDING_TURN.tune, work, change: () => router.push(docs.value) })) return work
  }
  await new Promise((resolve) => setTimeout(resolve, 520))
  return router.push(docs.value)
}
</script>
<template>
  <main>
    <section class="relative overflow-hidden">
      <div class="mx-auto max-w-[1200px] border-x border-border bg-background">
        <div class="relative flex min-h-[max(560px,calc(100svh-64px))] flex-col items-center justify-center px-4 pt-28 pb-20 text-center sm:px-5 sm:pt-32 sm:pb-24">
          <h1 class="font-display text-[46px] leading-[1] tracking-[-0.015em] text-balance text-foreground sm:text-[clamp(46px,7.2vw,104px)] sm:whitespace-nowrap">
            <span class="enter -m-6 block p-6" :style="first(.4)">{{ t.hero.lines.join(' ') }}</span>
          </h1>
          <p class="enter mt-6 max-w-[40ch] text-lead leading-relaxed text-balance text-muted-foreground sm:text-[19px]" :style="first(.6,'12px')">{{ locale === 'tr' ? "WebGL2 ile çizilen Vue bileşenleri." : 'Vue components drawn in WebGL2.' }}</p>
          <div ref="root" class="enter mt-12 flex w-full justify-center" :style="first(.75,'12px')">
            <div data-sweep-keep class="-mx-20 -mt-12 -mb-28 box-content w-full max-w-sm rounded-[80px] px-20 pt-12 pb-28">
              <GlassSlideToConfirm size="xl" :label="t.hero.slide" :fill="false" :pending-label="t.hero.opening" :success-label="t.hero.opening" :on-confirm="openDocs" />
            </div>
          </div>
        </div>
      </div>
    </section>
    <section class="mx-auto max-w-[1200px] border border-border px-6 pt-24 pb-32 sm:pt-28 md:pb-40">
      <p class="mx-auto max-w-[30ch] text-center font-display text-[26px] leading-[1.18] tracking-[-0.01em] text-balance sm:text-[36px]">
        <span class="text-foreground">{{t.set.title}}</span> <span class="text-muted-foreground">{{t.set.description}}</span>
      </p>
      <ul class="mx-auto mt-10 flex max-w-[52rem] flex-wrap justify-center gap-x-5 gap-y-2 text-body text-muted-foreground">
        <li v-for="entry in CATALOG" :key="entry.slug"><RouterLink :to="{ ...docs, params: {...docs.params, slug: entry.slug }}">{{entry.title[locale]}}</RouterLink></li>
        <li><RouterLink :to="docs" class="text-foreground">{{t.nav.allComponents}} →</RouterLink></li>
      </ul>
    </section>
    <section class="mx-auto grid max-w-[1200px] grid-cols-2 border-x border-border sm:grid-cols-5">
      <div v-for="framework in FRAMEWORKS" :key="framework.id" class="border-r border-b border-border p-6 text-center">
        <p class="font-display text-xl">{{framework.name}}</p><p class="mt-3 text-caption text-muted-foreground">{{framework.id === 'vue' ? (locale === 'tr' ? 'Vue sürümü' : 'Vue port') : ''}}</p>
      </div>
    </section>
    <section class="mx-auto max-w-[1200px] border-x border-border px-6 py-28 sm:px-10 md:py-40">
      <h2 class="mx-auto max-w-[20ch] text-center font-display text-[32px] leading-[1.06] tracking-[-0.01em] text-balance sm:text-[48px]">{{t.facts.title}}</h2>
      <div class="mt-16 grid gap-14 md:mt-24 md:grid-cols-3 md:gap-8">
        <div v-for="item in t.facts.items" :key="item.fig" class="flex flex-col items-center text-center">
          <p class="font-mono text-caption text-muted-foreground">{{item.fig}}</p>
          <p class="mt-6 text-[64px] leading-none font-semibold tracking-[-0.05em] tabular-nums sm:text-[80px]">{{item.stat}}</p>
          <p class="mt-4 text-lead font-medium">{{item.title}}</p>
          <p class="mt-3 max-w-[32ch] text-body leading-relaxed text-muted-foreground">{{item.body}}</p>
        </div>
      </div>
    </section>
  </main>
</template>
