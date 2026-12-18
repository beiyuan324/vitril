<script lang="ts">
// All copy buttons share one clipboard. A delayed page download must yield
// to a newer code/command copy. Only browser click handlers set this value.
let pendingCopy:AbortController|undefined
</script>

<script setup lang="ts">
import { computed, onScopeDispose, shallowRef, watch } from 'vue'
import { UI } from './ui'

defineOptions({ inheritAttrs: false })
const props=defineProps<{locale:'en'|'tr';text?:string|(()=>string);page?:string;label?:string}>()
const labels=computed(()=>{
 const ui=UI[props.locale]
 return {idle:props.label??(props.page?ui.docs.copyPage:ui.code.copy),copied:ui.code.copied,failed:ui.code.failed}
})
const state=shallowRef<'idle'|'copied'|'failed'>('idle')
let resetTimer:ReturnType<typeof setTimeout>|undefined
let request:AbortController|undefined

function reset(){
 request?.abort()
 if(pendingCopy===request)pendingCopy=undefined
 request=undefined
 clearTimeout(resetTimer)
 resetTimer=undefined
 state.value='idle'
}
watch(()=>[props.locale,props.page,props.text],reset)
onScopeDispose(reset)

async function copy(){
 reset()
 pendingCopy?.abort()
 const current=new AbortController()
 request=current
 pendingCopy=current
 let result:'copied'|'failed'
 try {
  let text=typeof props.text==='function'?props.text():props.text
  if(props.page){
   const response=await fetch(props.page,{signal:current.signal})
   if(!response.ok||response.headers.get('content-type')?.includes('text/html'))throw new Error('Markdown unavailable')
   text=await response.text()
  }
  if(current.signal.aborted)return
  if(!text)throw new Error('No text to copy')
  await navigator.clipboard.writeText(text)
  result='copied'
 } catch {
  result='failed'
 }
 if(current.signal.aborted)return
 pendingCopy=undefined
 request=undefined
 state.value=result
 resetTimer=setTimeout(reset,result==='failed'?3200:1400)
}
</script>
<template>
 <!-- Reserve the widest localized label so a result cannot reflow its siblings. -->
 <button v-bind="$attrs" class="inline-grid max-w-full shrink-0 cursor-pointer justify-items-center" type="button" @click="copy">
  <span v-for="(label,key) in labels" :key="key" class="col-start-1 row-start-1" :class="state!==key&&'invisible'">{{label}}</span>
 </button>
 <span role="status" class="sr-only">{{state==='idle'?'':labels[state]}}</span>
</template>
