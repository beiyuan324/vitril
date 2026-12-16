<script lang="ts">
import { defineAsyncComponent } from 'vue'
// Hydrate the tabs with Docs. Only the live example and optional tempo
// control need the component bundle; keep their loaders shared across panels.
const content = () => import('./DocExampleContent')
const DocExample = defineAsyncComponent(() => content().then(m => m.DocExample))
const Switch = defineAsyncComponent(() => content().then(m => m.Switch))
</script>

<script setup lang="ts">
import { shallowRef, useId } from 'vue'
import { UI } from './ui'
import DocCopyButton from './DocCopyButton.vue'
defineProps<{slug:string;example:string;locale:'en'|'tr';code:string;showTempo?:boolean}>()
const quick=defineModel<boolean>('quick',{default:false})
const tab=shallowRef<'preview'|'code'>('preview')
// The outer route can hydrate before either child. Keep the original SSR
// geometry but don't expose its controls until their own handlers exist.
const exampleReady=shallowRef(false)
const tempoReady=shallowRef(false)
function mountExample(){exampleReady.value=true}
function mountTempo(){tempoReady.value=true}
const key=useId()
function onKey(e:KeyboardEvent){
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault()
 tab.value=e.key==='Home'?'preview':e.key==='End'?'code':tab.value==='preview'?'code':'preview'
 document.getElementById(key+'-'+tab.value)?.focus()
}
const css='rounded-md px-2.5 py-1.5 text-ui text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-[#3291ff] aria-selected:bg-muted aria-selected:text-foreground'
</script>
<template>
 <section class="overflow-hidden rounded-2xl border border-border bg-background">
  <div class="flex min-h-11 flex-wrap items-center gap-1 border-b border-border px-2 py-1">
   <div role="tablist" :aria-label="UI[locale].code.example" class="flex max-w-full flex-wrap gap-1" @keydown="onKey">
    <button v-for="name in (['preview','code'] as const)" :id="key+'-'+name" :key="name" type="button" role="tab" :aria-selected="tab===name" :aria-controls="key+'-'+name+'-panel'" :tabindex="tab===name?0:-1" :class="css" @click="tab=name">{{UI[locale].code[name]}}</button>
   </div>
   <span class="ml-auto hidden truncate pr-2 font-mono text-micro text-muted-foreground sm:block">{{example}}.vue</span>
   <div v-if="showTempo" :inert="!tempoReady" :aria-hidden="!tempoReady||undefined" class="contents [&[inert]>div]:opacity-60">
    <Switch v-model="quick" size="sm" color="#ff9500" :label="UI[locale].tempo.quick" class="ml-auto mr-1 sm:ml-0" @vue:mounted="mountTempo"/>
   </div>
  </div>
  <div v-show="tab==='preview'" :id="key+'-preview-panel'" role="tabpanel" :aria-labelledby="key+'-preview'" :aria-describedby="exampleReady?undefined:key+'-preview-note'" class="relative">
   <div :inert="!exampleReady" :aria-hidden="!exampleReady||undefined" class="min-h-[340px] [&[inert]]:opacity-60">
    <DocExample :slug="slug" :example="example" class="!min-h-[340px] !rounded-none !border-0" @vue:mounted="mountExample"/>
   </div>
   <p v-if="!exampleReady" :id="key+'-preview-note'" class="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center text-center text-caption">
    <span class="rounded-md border border-border bg-background px-2 py-1 text-foreground">
     <span class="preview-static">{{UI[locale].code.requiresJavaScript}}</span>
     <span class="preview-loading">{{UI[locale].code.loadingPreview}}</span>
    </span>
   </p>
  </div>
  <div v-show="tab==='code'" :id="key+'-code-panel'" role="tabpanel" :aria-labelledby="key+'-code'">
   <div class="px-3 pt-2 pb-3 sm:p-4">
    <div class="mb-2 flex flex-wrap items-center justify-end gap-3">
     <span aria-hidden="true" class="mr-auto min-w-[min(100%,6em)] font-mono text-micro leading-tight text-muted-foreground [overflow-wrap:anywhere] sm:hidden">{{example}}.vue</span>
     <DocCopyButton v-if="tab==='code'" :locale="locale" :text="code" class="rounded-md border border-border px-2 py-1 text-ui"/>
    </div>
    <pre tabindex="0" role="region" :aria-label="UI[locale].code.code+': '+example+'.vue'" class="overflow-x-auto rounded-md bg-code p-2 text-xs leading-relaxed"><code>{{code}}</code></pre>
   </div>
  </div>
 </section>
</template>
<style scoped>
.preview-loading,#app[data-vue-ready=true] .preview-static{display:none}
#app[data-vue-ready=true] .preview-loading{display:inline}
</style>
