<script setup lang="ts">
import { computed, defineAsyncComponent, onServerPrefetch, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import catalog from '../docs/data/catalog.json'
import navigation from '../docs/data/navigation.json'
import type { DocPage } from '../docs/content'
import { hasDoc, loadDoc, readInitialDoc } from '../docs/load'
import { UI } from './ui'
const Example = defineAsyncComponent(() => import('./DocExample.vue'))
const route = useRoute()
const locale = computed(() => route.params.locale === 'tr' ? 'tr' : 'en')
const localized = (slug?: string) => ({name:'docs',params:{locale:route.params.locale || '',slug:slug || ''}})
const page = shallowRef<DocPage>()
const slug = computed(() => typeof route.params.slug==='string'&&route.params.slug ? route.params.slug : 'introduction')
page.value=readInitialDoc(slug.value)
onServerPrefetch(async()=>{page.value=await loadDoc(slug.value)})
watch(slug, (s,_,cleanup)=>{
 if(typeof document==='undefined' || page.value?.slug===s)return
 let stale=false
 cleanup(()=>{stale=true})
 page.value=readInitialDoc(s)
 if(!page.value)void loadDoc(s).then(item=>{if(!stale)page.value=item})
},{immediate:true})
const copied=shallowRef('')
async function copy(key:string,value:string){
 try {await navigator.clipboard.writeText(value);copied.value=key;setTimeout(()=>{if(copied.value===key)copied.value=''},1400)} catch {}
}
function codeFor(entry:string){
 const name=page.value?.name||'GlassButton'
 const components:Record<string,string>={
   GlassTabs:'<GlassTabs v-model="tab" :options="options" aria-label="View" />',
   Switch:'<Switch v-model="enabled" label="Notifications" />',
   Checkbox:'<Checkbox v-model="checked" label="Remember this device" />',
   RangeSlider:'<RangeSlider v-model="value" label="Volume" />',
   GlassSlideToConfirm:'<GlassSlideToConfirm label="Slide to confirm" :on-confirm="save" />',
   GlassDateReel:'<GlassDateReel v-model="date" mode="datetime" />',
   GlassSelect:'<GlassSelect v-model="role" label="Role" :options="roles" />',
   sweepPage:'<GlassButton @click="turn">Turn page</GlassButton>',
 }
 return ['<script setup lang="ts">',`import { ${name} } from '@/components/liquid-glass'`,'</'+'script>','', '<template>', '  '+(components[name] ?? `<${name}>${entry.includes('tinted')?'Save':'Example'}</${name}>`),'</template>'].join('\n')
}
const navGroups=computed(()=>['start','components'].map(group=>({group,items:navigation.filter(x=>x.group===group)})))
</script>
<template>
 <main class="mx-auto grid max-w-[1200px] border-x border-border lg:grid-cols-[220px_minmax(0,1fr)]">
  <nav aria-label="Documentation" class="border-b border-border p-5 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-r">
   <div v-for="{group,items} in navGroups" :key="group" class="mb-6">
    <h2 class="mb-3 font-mono text-caption uppercase tracking-wider text-faint">{{group==='start'?(locale==='tr'?'Başlarken':'Get started'):(locale==='tr'?'Bileşenler':'Components')}}</h2>
    <ul class="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
     <li v-for="entry in items" :key="entry.slug"><RouterLink :to="localized(entry.slug==='introduction'?undefined:entry.slug)" :aria-current="slug===entry.slug?'page':undefined" class="block rounded-md px-2 py-1 text-ui text-muted-foreground hover:bg-muted hover:text-foreground aria-[current=page]:bg-muted aria-[current=page]:font-semibold aria-[current=page]:text-foreground">{{entry.title[locale]}}</RouterLink></li>
    </ul>
   </div>
  </nav>
  <article class="min-w-0 p-6 sm:p-12">
   <template v-if="page">
    <p v-if="page.verb" class="mb-2 font-mono text-caption uppercase tracking-wider text-faint">{{page.verb[locale]}}</p>
    <h1 class="font-display text-[clamp(2.6rem,6vw,4.6rem)] leading-none">{{page.title[locale]}}</h1>
    <p class="mt-5 max-w-2xl text-lead text-muted-foreground">{{page.description[locale]}}</p>
    <Example v-if="page.hero" :key="page.hero" :slug="page.slug" :example="page.hero" class="mt-9" />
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
     <section v-else-if="block.type==='demo'" class="mt-8">
      <h3 v-if="block.title" class="mb-3 text-title font-medium">{{block.title[locale]}}</h3>
      <Example :slug="page.slug" :example="block.id" />
      <details class="mt-2 rounded-xl border border-border px-4 py-3"><summary class="cursor-pointer text-ui font-medium">Vue example</summary><pre class="mt-2 overflow-x-auto text-xs"><code>{{codeFor(block.id)}}</code></pre></details>
     </section>
     <section v-else-if="block.type==='code'" class="mt-5 rounded-xl border border-border bg-muted p-4">
      <div class="mb-2 flex justify-between gap-3 text-ui"><span>Vue example</span><button type="button" class="cursor-pointer" @click="copy('code'+i,codeFor(block.title??''))">{{copied==='code'+i?'Copied':'Copy'}}</button></div>
      <pre class="overflow-x-auto text-xs"><code>{{codeFor(block.title??'')}}</code></pre>
     </section>
     <section v-else-if="block.type==='install'" class="mt-6 rounded-xl border border-border bg-muted p-4">
      <p class="text-ui font-semibold">Vue 3 · Tailwind CSS 4</p>
      <p class="mt-2 text-body-sm">Use the Vue checkout, or copy the generated source registry entry into a Vue project. The upstream React shadcn registry installs React components instead.</p>
      <div class="mt-2 flex justify-between gap-3"><code class="overflow-auto text-xs">npm ci &amp;&amp; npm run dev</code><button class="cursor-pointer text-ui" type="button" @click="copy('install'+i,'npm ci && npm run dev')">{{copied==='install'+i?'Copied':'Copy'}}</button></div><a :href="'/r/'+block.item+'.json'" class="mt-2 inline-block text-xs underline">Vue source registry JSON</a>
     </section>
     <dl v-else-if="block.type==='props'" class="mt-6 divide-y divide-border rounded-xl border border-border px-4">
      <div v-for="row in block.rows" :key="row.name" class="grid gap-1 py-3 sm:grid-cols-[10rem_1fr]"><dt class="font-mono text-ui">{{row.name}}</dt><dd class="break-words text-body-sm text-muted-foreground">{{row.description[locale]}} <small v-if="row.default" class="font-mono">({{row.default}})</small></dd></div>
     </dl>
     <div v-else-if="block.type==='when'" class="mt-6 grid gap-4 sm:grid-cols-2">
      <div v-for="entry in [{label:'Use it for',items:block.use},{label:'Not for',items:block.avoid}]" :key="entry.label" class="rounded-xl border border-border p-4"><h3 class="font-semibold">{{entry.label}}</h3><ul class="mt-2 list-disc pl-4 text-body-sm text-muted-foreground"><li v-for="item in entry.items" :key="item[locale]">{{item[locale]}}</li></ul></div>
     </div>
    </template>
    <RouterLink to="/demo" class="mt-10 inline-block underline">Open the all-components demo →</RouterLink>
   </template>
   <template v-else-if="!hasDoc(slug)"><h1 class="font-display text-5xl">{{locale==='tr'?'Sayfa bulunamadı':'Page not found'}}</h1><RouterLink :to="localized()" class="mt-6 inline-block underline">{{UI[locale].nav.allComponents}}</RouterLink></template>
  </article>
 </main>
</template>
