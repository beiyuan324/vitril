<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { UI } from './site/ui'
import {LOGO_MARK,LOGO_NAME} from './site/wordmark'
import VERSION from './docs/data/version.json'
import { LOCALE_KEY } from './site/i18n'
import { turnTheme, useTheme } from './site/theme'
const [scheme] = useTheme()
const route = useRoute()
const locale = computed(() => route.params.locale === 'tr' ? 'tr' : 'en')
const t = computed(() => UI[locale.value])
const loc = (path = '') => `${locale.value === 'tr' ? '/tr' : ''}${path || '/'}`
watch(locale, (lang) => { if (typeof document !== 'undefined') document.documentElement.lang = lang }, { immediate: true })
function rememberLocale() { try { localStorage.setItem(LOCALE_KEY, locale.value === 'tr' ? 'en' : 'tr') } catch {} }
function theme(e: MouseEvent) {
  if (e.currentTarget instanceof Element) turnTheme(scheme.value === 'light' ? 'dark' : 'light', e.currentTarget)
}

</script>
<template>
  <header class="relative z-10 border-b border-border bg-background/90">
    <div class="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-5 px-5">
      <div class="relative flex h-11 shrink-0 items-center">
        <RouterLink :to="loc()" aria-label="Liquid Glass UI"><svg viewBox="0 -3 505 350" fill="currentColor" aria-hidden="true" class="h-10 w-auto"><path v-for="d in LOGO_NAME" :key="d" :d="d"/><path v-for="d in LOGO_MARK" :key="d" :d="d" fill-rule="evenodd" clip-rule="evenodd"/></svg></RouterLink>
        <RouterLink :to="loc('/changelog')" class="absolute bottom-0 left-9 whitespace-nowrap text-[.625rem] text-faint hover:text-foreground">v{{VERSION}} Beta</RouterLink>
      </div>
      <nav aria-label="Main navigation" class="flex items-center gap-3 text-sm text-muted-foreground sm:gap-5">
        <RouterLink :to="loc('/docs')">{{ t.nav.allComponents }}</RouterLink>
        <RouterLink to="/demo">Demo</RouterLink>
        <a href="https://github.com/bilalgursen/liquid-glass">GitHub</a>
        <RouterLink :to="{name: route.name ?? 'home', params: {...route.params, locale: locale === 'tr' ? '' : 'tr'}}" hreflang="tr" @click="rememberLocale">{{locale === 'tr' ? 'EN' : 'TR'}}</RouterLink>
        <button type="button" class="cursor-pointer rounded-full border border-border px-2" aria-label="Change color theme" @click="theme">◑</button>
      </nav>
    </div>
  </header>
  <RouterView />
  <footer class="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 border border-border px-5 py-6 text-ui text-muted-foreground">
    <span>Liquid Glass UI · Vue port</span>
    <div class="flex gap-4"><RouterLink :to="loc('/changelog')">Changelog</RouterLink><RouterLink :to="loc('/sponsors')">Sponsors</RouterLink><a href="https://github.com/bilalgursen/liquid-glass">Original source</a></div>
  </footer>
</template>
