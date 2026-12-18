<script setup lang="ts">
import { computed, onScopeDispose, onServerPrefetch, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import catalog from '../docs/data/catalog.json'
import navigation from '../docs/data/navigation.json'
import type { DocPage } from '../docs/content'
import { hasDoc, loadDoc, readInitialDoc } from '../docs/load'
import { UI } from './ui'
import DocCopyButton from './DocCopyButton.vue'
import {fullLibraryExamples, vueExampleFor} from '../docs/vue-examples'
import news from '../docs/data/component-news.json'
import {setGlassTempo} from '../components/liquid-glass/engine'
import Example from './DocPreview.vue'
import {createDocPreviewContent} from './doc-preview-content'
const quick=shallowRef(false)
watch(quick,on=>setGlassTempo(on?'quick':'default'))
onScopeDispose(()=>setGlassTempo('default'))
const route = useRoute()
const locale = computed(() => route.params.locale === 'tr' ? 'tr' : 'en')
const localized = (slug?: string) => ({name:'docs',params:{locale:route.params.locale || '',slug:slug || ''}})
const page = shallowRef<DocPage>()
const failed=shallowRef(false)
// Only examples on the same article share a result; deliberate navigation may
// start a new attempt on a different article, without background retries.
const previewContent=computed(()=>createDocPreviewContent(locale.value+':'+(page.value?.slug??'')))
const slug = computed(() => typeof route.params.slug==='string'&&route.params.slug ? route.params.slug : 'introduction')
page.value=readInitialDoc(slug.value)
onServerPrefetch(async()=>{page.value=await loadDoc(slug.value)})
watch(slug, (s,_,cleanup)=>{
 if(typeof document==='undefined')return
 failed.value=false
 if(page.value?.slug===s)return
 if(!hasDoc(s)){page.value=undefined;return}
 let stale=false
 cleanup(()=>{stale=true})
 page.value=readInitialDoc(s)
 if(!page.value)void loadDoc(s).then(item=>{
  if(stale)return
  page.value=item
  failed.value=!item
 },()=>{if(!stale)failed.value=true})
},{immediate:true})
const loading=computed(()=>!page.value&&!failed.value&&hasDoc(slug.value))
// A failed module import can be cached. Reload the prerendered page rather
// than asking the same JS context to retry its failed dependency.
function reload(){window.location.reload()}
function codeFor(entry:string,source?:string){
 return entry.endsWith('.vue') && source ? source : vueExampleFor(page.value?.slug??'button',entry)
}
const revision=computed(()=>(news as Record<string,{badge:string|null;latest:{kind:string;version:string;text:{en:string;tr:string}}|null}>)[slug.value])
const index=computed(()=>navigation.findIndex(x=>x.slug===slug.value))
const before=computed(()=>navigation[index.value-1])
const after=computed(()=>navigation[index.value+1])
const md=computed(()=>(locale.value==='tr'?'/tr':'')+'/docs/'+slug.value+'.md')
const navGroups=computed(()=>['start','components'].map(group=>({group,items:navigation.filter(x=>x.group===group)})))
</script>
<template>
 <main class="site-frame relative mx-auto flex min-h-[calc(100dvh-4rem)] site-rails max-w-[1320px] gap-10 border-x border-rail px-4 sm:px-6 lg:pl-0 xl:gap-14">
  <aside class="sticky top-16 hidden h-[calc(100dvh-4rem)] w-[248px] shrink-0 flex-col px-4 py-8 lg:flex [@media(max-height:20rem)]:overflow-y-auto [@media(max-height:20rem)]:py-2 [@media(max-height:10rem)]:static! [@media(max-height:10rem)]:h-auto! [@media(max-height:10rem)]:self-start">
   <nav :aria-label="UI[locale].nav.docs" class="flex min-h-0 flex-1 flex-col gap-7 overflow-y-auto overscroll-contain text-ui [scrollbar-width:thin] [@media(max-height:20rem)]:flex-none [@media(max-height:20rem)]:overflow-visible">
    <div class="flex flex-col gap-0.5"><h2 class="pb-2 pl-3 text-caption font-medium text-muted-foreground">{{locale==='tr'?'Çerçeve':'Framework'}}</h2>
      <div v-for="fw in ['React','Vue','Svelte','Solid','Angular']" :key="fw" :class="['flex h-8 items-center gap-2 px-3',fw==='Vue'?'font-medium text-foreground':'text-muted-foreground']"><span aria-hidden="true">{{fw==='React'?'⚛':fw==='Vue'?'▼':'◇'}}</span>{{fw}}<span v-if="fw!=='Vue'&&fw!=='React'" class="ml-auto text-micro">{{UI[locale].docs.soon}}</span></div>
    </div>
    <div v-for="{group,items} in navGroups" :key="group" class="flex flex-col gap-0.5">
     <h2 class="pb-2 pl-3 text-caption font-medium text-muted-foreground">{{group==='start'?(locale==='tr'?'Başlarken':'Get started'):(locale==='tr'?'Bileşenler':'Components')}}</h2>
     <RouterLink v-for="entry in items" :key="entry.slug" :to="localized(entry.slug==='introduction'?undefined:entry.slug)" :aria-current="slug===entry.slug?'page':undefined"
      class="flex h-8 items-center rounded-lg px-3 text-ui text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:font-medium aria-[current=page]:text-foreground"><span class="truncate">{{entry.title[locale]}}</span></RouterLink>
    </div>
    <div class="flex flex-col gap-2"><h2 class="pl-3 text-caption font-medium text-muted-foreground">{{UI[locale].docs.resources}}</h2><a :href="(locale==='tr'?'/tr':'')+'/llms.txt'" class="px-3 font-mono">llms.txt</a></div>
   </nav>
   <RouterLink :to="(locale==='tr'?'/tr':'')+'/changelog'" class="mt-4 flex items-center justify-between rounded-xl border border-border bg-background p-3 text-ui">{{UI[locale].nav.whatsNew}} <span aria-hidden="true">›</span></RouterLink>
  </aside>
  <article :aria-busy="loading||undefined" class="mx-auto flex w-full max-w-[760px] min-w-0 flex-1 flex-col gap-5 py-10 md:py-14">
   <template v-if="page">
    <header class="flex flex-col gap-3 pb-3">
      <span role="status" class="sr-only">{{previewContent.failed.value?UI[locale].code.previewFailed:''}}</span>
      <div class="flex flex-wrap items-center justify-between gap-4">
       <p class="font-mono text-caption text-faint">{{page.group==='components'? (locale==='tr'?'Bileşenler':'Components') : (locale==='tr'?'Başlarken':'Get started')}}</p>
       <div class="flex items-center gap-1.5">
        <RouterLink v-if="before" :to="localized(before.slug==='introduction'?undefined:before.slug)" :aria-label="'Previous: '+before.title[locale]" class="grid size-[max(1.25em,28px)] place-items-center rounded-md border border-border leading-none text-faint hover:text-foreground">←</RouterLink>
        <RouterLink v-if="after" :to="localized(after.slug)" :aria-label="'Next: '+after.title[locale]" class="grid size-[max(1.25em,28px)] place-items-center rounded-md border border-border leading-none text-faint hover:text-foreground">→</RouterLink>
       </div>
      </div>
      <h1 class="flex flex-wrap items-center gap-3 font-display text-[40px] leading-[1.05] tracking-[-0.01em] text-foreground">{{page.title[locale]}}</h1>
      <p class="max-w-[60ch] text-lead text-muted-foreground">{{page.description[locale]}}</p>
      <div class="flex flex-wrap gap-2 pt-1">
       <DocCopyButton :locale="locale" :page="md" class="rounded-md border border-border px-2.5 py-1.5 text-caption text-muted-foreground hover:text-foreground"/>
       <a :href="md" class="rounded-md border border-border px-2.5 py-1.5 text-caption text-muted-foreground hover:text-foreground">Markdown</a>
       <a v-if="page.group==='components'" :href="'/r/'+page.slug+'.json'" class="rounded-md border border-border px-2.5 py-1.5 text-caption text-muted-foreground hover:text-foreground">Source ↗</a>
      </div>
    </header>
    <details v-if="revision?.latest" class="rounded-xl border border-border bg-background p-3 text-ui">
      <summary class="flex flex-wrap cursor-pointer items-center gap-2"><span>{{page.slug==='toast'?(locale==='tr'?'React sürüm notu':'Upstream React release'):'Latest change'}}</span><span class="rounded-full bg-muted px-2 text-micro capitalize">{{revision.latest.kind}}</span><span class="font-mono text-micro text-faint">v{{revision.latest.version}}</span><span class="flex-1 truncate text-muted-foreground">{{revision.latest.text[locale]}}</span></summary>
      <p class="mt-3 text-muted-foreground">{{revision.latest.text[locale]}}</p>
      <p v-if="page.slug==='toast'" class="mt-3">{{locale==='tr'?'Vue sürümünde ayrı kuyruklar birbirinin bildirimlerini temizlemez.':'In Vue, separate queues do not clear each other’s notifications.'}}</p>
    </details>
    <Example v-if="page.hero" :key="previewContent.key+':'+page.hero" :content="previewContent" :slug="page.slug" :example="page.hero" :locale="locale" :code="codeFor(page.hero)" :show-tempo="page.tempo" v-model:quick="quick" />
    <template v-for="(block,i) in page.blocks" :key="i">
     <h2 v-if="block.type==='h'" class="mt-10 font-display text-2xl">{{block.text[locale]}}</h2>
     <p v-else-if="block.type==='p'||block.type==='note'" :class="['mt-4 max-w-[70ch] text-body text-muted-foreground',block.type==='note'&&'rounded-xl border border-border bg-muted/50 p-3']">{{block.text[locale]}}</p>
     <ul v-else-if="block.type==='list'" class="mt-4 list-disc space-y-1 pl-5 text-body text-muted-foreground"><li v-for="item in block.items" :key="item[locale]">{{item[locale]}}</li></ul>
     <div v-else-if="block.type==='index'" class="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <RouterLink v-for="entry in catalog" :key="entry.slug" :to="localized(entry.slug)" class="group rounded-xl border border-border p-5 hover:bg-muted">
       <div class="font-semibold">{{entry.title[locale]}} <span class="opacity-0 group-hover:opacity-100">→</span></div><div class="mt-2 text-body-sm text-muted-foreground">{{entry.signature?.[locale]}}</div>
      </RouterLink>
     </div>
     <div v-else-if="block.type==='frameworks'" class="mt-6 flex flex-wrap gap-2"><span v-for="fw in ['Vue','React','Svelte','Solid','Angular']" :key="fw" :class="['rounded-full border border-border px-4 py-2',fw==='Vue'&&'bg-muted font-semibold']">{{fw}}</span></div>
     <section v-else-if="block.type==='example'" class="mt-8">
      <h3 v-if="block.title" class="mb-3 text-title font-medium">{{block.title[locale]}}</h3>
      <Example :key="previewContent.key+':'+block.id" :content="previewContent" :slug="page.slug" :example="block.id" :locale="locale" :code="codeFor(block.id)" v-model:quick="quick" />
     </section>
     <section v-else-if="block.type==='code'" class="mt-5 rounded-xl border border-border bg-muted p-4">
      <div class="mb-2 flex flex-wrap justify-between gap-3 text-ui"><span>Vue example</span><DocCopyButton :locale="locale" :text="codeFor(block.title??'',block.code)"/></div>
      <pre class="overflow-x-auto text-xs"><code>{{codeFor(block.title??'',block.code)}}</code></pre>
     </section>
     <section v-else-if="block.type==='install'" class="mt-6 rounded-xl border border-border bg-muted p-4">
      <p class="text-ui font-semibold">Vue 3 · Tailwind CSS 4</p>
      <p class="mt-2 text-body-sm">{{locale==='tr'?'Vitril deposunda yerel örnekleri çalıştır:':'Run the local examples in the Vitril checkout:'}}</p>
      <div class="mt-2 flex flex-wrap justify-between gap-3"><code class="overflow-auto text-xs">npm ci &amp;&amp; npm run dev</code><DocCopyButton :locale="locale" text="npm ci &amp;&amp; npm run dev" class="text-ui"/></div>
      <p class="mt-3 text-body-sm [overflow-wrap:anywhere]">
       {{locale==='tr'?'Kendi projene ekle:':'Add to your project:'}}
       <a :href="'/r/'+block.item+'.json'" class="underline">/r/{{block.item}}.json</a> ·
       <RouterLink v-if="block.item!=='liquid-glass'" :to="localized('installation')" class="underline">{{locale==='tr'?'Kurulum':'Installation'}}</RouterLink>
       <span v-else>shadcn-vue</span>
      </p>
      <p v-if="fullLibraryExamples[block.item]" class="mt-2 text-body-sm [overflow-wrap:anywhere]">
       {{fullLibraryExamples[block.item][locale]}}:
       <a href="/r/liquid-glass.json" class="underline">{{locale==='tr'?'Tüm kütüphane':'Full library'}} (/r/liquid-glass.json)</a>
      </p>
     </section>
     <dl v-else-if="block.type==='props'" class="mt-6 divide-y divide-border rounded-xl border border-border px-4">
      <div v-for="row in block.rows" :key="row.name" class="grid grid-cols-1 gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)]"><dt class="font-mono text-ui">{{row.name}}</dt><dd class="text-body-sm text-muted-foreground">{{row.description[locale]}} <small v-if="row.default" class="font-mono">({{row.default}})</small></dd></div>
     </dl>
     <div v-else-if="block.type==='when'" class="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div v-for="entry in [{label:'Use it for',items:block.use},{label:'Not for',items:block.avoid}]" :key="entry.label" class="rounded-xl border border-border p-4"><h3 class="font-semibold">{{entry.label}}</h3><ul class="mt-2 list-disc pl-4 text-body-sm text-muted-foreground"><li v-for="item in entry.items" :key="item[locale]">{{item[locale]}}</li></ul></div>
     </div>
    </template>
   </template>
   <p v-else-if="loading" role="status" class="text-body text-muted-foreground [overflow-wrap:anywhere]">{{UI[locale].docs.loading}}</p>
   <div v-else class="[overflow-wrap:anywhere]">
    <template v-if="failed">
     <p role="alert" class="text-body">{{UI[locale].docs.loadFailed}}</p>
     <button type="button" class="mt-4 block cursor-pointer underline" @click="reload">{{UI[locale].docs.reload}}</button>
    </template>
    <h1 v-else class="font-display text-5xl">{{UI[locale].notFound.title}}</h1>
    <RouterLink :to="localized()" class="mt-4 inline-block underline">{{UI[locale].nav.allComponents}}</RouterLink>
   </div>
  </article>
 </main>
</template>
