<script setup lang="ts">
import { shallowRef, useId } from 'vue'
import { UI } from './ui'
import { Switch } from '../components/liquid-glass'
const props=defineProps<{slug:string;example:string;locale:'en'|'tr';code:string;showTempo?:boolean}>()
const quick=defineModel<boolean>('quick',{default:false})
import DocExample from './DocExample.vue'
const tab=shallowRef<'preview'|'code'>('preview'), copied=shallowRef(false)
const key=useId()
function onKey(e:KeyboardEvent){
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
 e.preventDefault()
 tab.value=e.key==='Home'?'preview':e.key==='End'?'code':tab.value==='preview'?'code':'preview'
 document.getElementById(key+'-'+tab.value)?.focus()
}
async function copy(){try{await navigator.clipboard.writeText(props.code);copied.value=true;setTimeout(()=>copied.value=false,1400)}catch{}}
const css='rounded-md px-2.5 py-1.5 text-ui text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-[#3291ff] aria-selected:bg-muted aria-selected:text-foreground'
</script>
<template>
 <section class="overflow-hidden rounded-2xl border border-border bg-background">
  <div class="flex min-h-11 flex-wrap items-center gap-1 border-b border-border px-2">
   <div role="tablist" :aria-label="UI[locale].code.example" class="flex gap-1" @keydown="onKey">
    <button v-for="name in (['preview','code'] as const)" :id="key+'-'+name" :key="name" type="button" role="tab" :aria-selected="tab===name" :aria-controls="key+'-'+name+'-panel'" :tabindex="tab===name?0:-1" :class="css" @click="tab=name">{{UI[locale].code[name]}}</button>
   </div>
   <span class="ml-auto hidden truncate pr-2 font-mono text-micro text-muted-foreground sm:block">{{example}}.vue</span>
   <Switch v-if="showTempo" v-model="quick" size="sm" color="#ff9500" :label="UI[locale].tempo.quick" class="ml-auto mr-1 sm:ml-0"/>
  </div>
  <div v-show="tab==='preview'" :id="key+'-preview-panel'" role="tabpanel" :aria-labelledby="key+'-preview'">
   <DocExample :slug="slug" :example="example" class="!min-h-[340px] !rounded-none !border-0"/>
  </div>
  <div v-show="tab==='code'" :id="key+'-code-panel'" role="tabpanel" :aria-labelledby="key+'-code'">
   <div class="p-4"><button type="button" class="float-right rounded-md border border-border px-2 py-1 text-ui" @click="copy">{{copied?'Copied':'Copy'}}</button><pre class="overflow-x-auto p-3 text-xs leading-relaxed"><code>{{code}}</code></pre></div>
  </div>
 </section>
</template>
