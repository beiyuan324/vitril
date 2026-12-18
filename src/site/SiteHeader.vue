<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle, DialogTrigger,
 NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuRoot, NavigationMenuTrigger } from '../components/liquid-glass/reka-bridge.js'
import { turnTheme,useTheme,warmTheme } from './theme'
import { LOCALE_KEY, REPO_URL } from './i18n'
import Rivets from './Rivets.vue'
import { UI } from './ui'
import { LOGO_MARK } from './wordmark'
import VERSION from '../docs/data/version.json'
import navigation from '../docs/data/navigation.json'
defineProps<{home?:boolean}>()
const route=useRoute(), [scheme]=useTheme()
const locale=computed(()=>route.params.locale==='tr'?'tr':'en')
const t=computed(()=>UI[locale.value])
const docs=()=>locale.value==='tr'?'/tr/docs':'/docs'
const path=(p='')=>(locale.value==='tr'?'/tr':'')+(p||'/')
const start=computed(()=>navigation.filter(x=>x.group==='start'))
const drawer=shallowRef(false)
const drawerOpened=shallowRef(false)
// Keep one drawer DOM after first use. Repeatedly remounting the Reka
// dismissable layer lets its Vue dependency cache retain old detached nodes.
const header=shallowRef<HTMLElement>()
watch(drawer, (open,_,cleanup) => {
 if(!open)return
 drawerOpened.value=true
 const desktop=matchMedia('(min-width: 64rem)')
 function closeOnDesktop(){
  if(!desktop.matches)return
  drawer.value=false
  nextTick(()=>header.value?.querySelector<HTMLElement>('[data-docs-trigger]')?.focus())
 }
 desktop.addEventListener('change',closeOnDesktop)
 cleanup(()=>desktop.removeEventListener('change',closeOnDesktop))
 closeOnDesktop()
})
// The focus trap wraps with preventScroll. Keep both ends of a short
// drawer in view without moving the document or changing the tab order.
function showDrawerFocus(e:FocusEvent){
 const item=e.target
 if(item instanceof HTMLElement&&item!==e.currentTarget&&item.matches(':focus-visible')){
  item.scrollIntoView({block:'nearest',inline:'nearest'})
 }
}
function rememberLocale(){try{localStorage.setItem(LOCALE_KEY,locale.value==='tr'?'en':'tr')}catch{}}
function theme(e:MouseEvent){if(e.currentTarget instanceof Element)turnTheme(scheme.value==='light'?'dark':'light',e.currentTarget)}
const link='inline-flex items-center justify-center gap-1 rounded-full px-3 py-2 text-ui font-medium text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-[#3291ff]'
const small='grid size-9 shrink-0 place-items-center rounded-lg leading-none text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-[#3291ff]'
</script>
<template>
 <header ref="header" class="sticky top-0 site-frame z-40 h-16 border-b border-rail bg-background">
  <div class="relative mx-auto flex h-full site-rails max-w-[1320px] items-center justify-between gap-2 border-x border-rail px-3 sm:px-5">
   <Rivets :at="['bl','br']"/>
   <div class="flex shrink-0 flex-col items-start">
    <RouterLink :to="path()" aria-label="Vitril" class="inline-flex items-center gap-1 font-display text-[26px] leading-none tracking-[-.035em]">
     <svg viewBox="-78.01 -13.87 374.57 374.57" fill="currentColor" aria-hidden="true" class="size-7"><path v-for="d in LOGO_MARK" :key="d" :d="d" fill-rule="evenodd" clip-rule="evenodd"/></svg>
     Vitril
    </RouterLink>
    <RouterLink :to="path('/changelog')" class="ml-8 whitespace-nowrap text-[.625rem] leading-none text-faint hover:text-foreground">v{{VERSION}} Beta</RouterLink>
   </div>
   <NavigationMenuRoot class="absolute left-1/2 hidden -translate-x-1/2 items-center rounded-full border border-border bg-background/70 px-1 py-0.5 shadow-sm lg:flex" aria-label="Main navigation">
    <NavigationMenuList class="flex items-center gap-1">
     <NavigationMenuItem value="docs">
      <NavigationMenuTrigger data-docs-trigger :class="link">{{t.nav.docs}} <span aria-hidden="true" class="opacity-50">⌄</span></NavigationMenuTrigger>
      <!-- One panel needs no shared viewport or its global scroll/resize observers. -->
      <NavigationMenuContent class="[@media(max-height:10rem)]:max-h-none! absolute top-full left-1/2 mt-0.5 -translate-x-1/2 overflow-x-hidden overflow-y-auto overscroll-contain scroll-py-2 rounded-2xl border border-border bg-background p-2 shadow-xl"
       :class="home?'max-h-[calc(100dvh-4rem-var(--band))]':'max-h-[calc(100dvh-4rem)]'">
       <div class="w-[min(520px,calc(100vw-2rem))]">
        <ul class="flex flex-col gap-0.5">
         <li v-for="item in start" :key="item.slug"><NavigationMenuLink as-child>
          <RouterLink :to="docs()+(item.slug==='introduction'?'':'/'+item.slug)" :class="[link,'flex !justify-start']">{{item.title[locale]}}</RouterLink>
         </NavigationMenuLink></li>
         <li><NavigationMenuLink as-child><RouterLink :to="path('/changelog')" :class="[link,'flex !justify-start']">{{t.changelog.title}}</RouterLink></NavigationMenuLink></li>
         <li><NavigationMenuLink as-child><RouterLink :to="path('/sponsors')" :class="[link,'flex !justify-start']">{{t.sponsors.title}}</RouterLink></NavigationMenuLink></li>
        </ul>
       </div>
      </NavigationMenuContent>
     </NavigationMenuItem>
     <NavigationMenuItem><NavigationMenuLink as-child><RouterLink :to="docs()" :class="link">{{locale==='tr'?'Bileşenler':'Components'}}</RouterLink></NavigationMenuLink></NavigationMenuItem>
     <NavigationMenuItem><NavigationMenuLink as-child><RouterLink :to="docs()+'/ai'" :class="link">For AI</RouterLink></NavigationMenuLink></NavigationMenuItem>
     <NavigationMenuItem><NavigationMenuLink as-child><RouterLink :to="path('/sponsors')" :class="link">{{t.sponsors.title}}</RouterLink></NavigationMenuLink></NavigationMenuItem>
    </NavigationMenuList>
   </NavigationMenuRoot>
   <div class="flex shrink-0 items-center gap-1">
    <RouterLink v-if="['home','docs','changelog','sponsors','lab'].includes(String(route.name))" :to="{name:route.name??'home',params:{...route.params,locale:locale==='tr'?'':'tr'}}"
      :hreflang="locale==='tr'?'en':'tr'" :class="[small,'text-caption']" @click="rememberLocale">{{locale==='tr'?'EN':'TR'}}</RouterLink>
    <a :href="REPO_URL" :class="[small,'hidden sm:grid']" aria-label="GitHub" target="_blank" rel="noreferrer">
     <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="size-5"><path d="M12 .75a11.25 11.25 0 0 0-3.558 21.923c.563.103.767-.244.767-.542v-2.097c-3.13.68-3.793-1.33-3.793-1.33-.511-1.301-1.25-1.647-1.25-1.647-1.023-.7.077-.686.077-.686 1.13.079 1.724 1.158 1.724 1.158 1.005 1.723 2.637 1.225 3.279.936.102-.728.393-1.225.715-1.506-2.5-.284-5.13-1.25-5.13-5.56 0-1.229.44-2.234 1.159-3.022-.117-.284-.502-1.428.11-2.975 0 0 .945-.302 3.094 1.156a10.81 10.81 0 0 1 5.633 0c2.147-1.458 3.091-1.156 3.091-1.156.613 1.547.228 2.69.112 2.975.721.788 1.157 1.793 1.157 3.023 0 4.32-2.634 5.272-5.14 5.55.404.35.764 1.038.764 2.091v3.09c0 .3.202.65.772.54A11.252 11.252 0 0 0 12 .75Z"/></svg>
    </a>
    <button type="button" :class="small" :aria-label="t.theme.label" @pointerenter="warmTheme" @focus="warmTheme" @click="theme">
     <span class="dark:hidden" aria-hidden="true">☼</span><span class="hidden dark:inline" aria-hidden="true">☾</span>
    </button>
    <DialogRoot v-model:open="drawer" :unmount-on-hide="false">
     <DialogTrigger :class="[small,'lg:hidden']" :aria-label="t.nav.menu">☰</DialogTrigger>
     <DialogPortal v-if="drawerOpened">
      <DialogOverlay class="fixed inset-0 z-50 bg-black/35"/>
      <DialogContent class="site-frame fixed inset-y-0 right-0 z-[60] w-[min(20rem,100vw)] overflow-y-auto overscroll-contain scroll-py-2 border-l border-rail bg-background p-5" @focusin="showDrawerFocus">
       <div class="flex items-center justify-between"><DialogTitle class="font-display text-xl">Vitril</DialogTitle><DialogClose :class="small" :aria-label="t.nav.close">×</DialogClose></div>
       <nav class="mt-4 grid gap-2"><RouterLink v-for="item in start" :key="item.slug" :to="docs()+(item.slug==='introduction'?'':'/'+item.slug)" :class="link" @click="drawer=false">{{item.title[locale]}}</RouterLink>
        <RouterLink :to="docs()" :class="link" @click="drawer=false">{{t.nav.allComponents}}</RouterLink>
        <RouterLink :to="path('/changelog')" :class="link" @click="drawer=false">{{t.changelog.title}}</RouterLink>
        <RouterLink :to="path('/sponsors')" :class="link" @click="drawer=false">{{t.sponsors.title}}</RouterLink>
        <a :href="REPO_URL" :class="link">GitHub</a>
       </nav>
      </DialogContent>
     </DialogPortal>
    </DialogRoot>
   </div>
  </div>
 </header>
</template>
