<script setup lang="ts">
import { shallowRef, watch } from 'vue'
const props=withDefaults(defineProps<{word:string;shown:boolean;keep?:boolean}>(),{keep:false})
const text=shallowRef<HTMLSpanElement | null>(null),mark=shallowRef<HTMLSpanElement | null>(null)
const dims=shallowRef<{word:number;icon:number}>()
const motion='duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none'
watch([text,mark],([t,m],_,cleanup)=>{
 if(!t)return
 const change=()=>{
  const word=parseFloat(getComputedStyle(t).width),icon=m?parseFloat(getComputedStyle(m).width):0
  if(word>0&&(icon>0||!m)&&(!dims.value || dims.value.word!==word || dims.value.icon!==icon))dims.value={word,icon}
 }
 const ro=new ResizeObserver(change);ro.observe(t);if(m)ro.observe(m);change()
 cleanup(()=>ro.disconnect())
},{flush:'post'})
const open=()=>`max(var(--glass-open, 0), ${props.shown?1:0})`
</script>
<template>
 <span v-if="keep" class="inline-flex items-center">
   <slot />
   <span :aria-hidden="!shown" :class="['block overflow-hidden [interpolate-size:numeric-only] transition-[width,opacity]',motion]"
     :style="dims?{width:'calc('+dims.word+'px * '+open()+')',opacity:open()}:{maxWidth:'calc(999px * '+open()+')',opacity:open()}">
     <span ref="text" class="block w-max ps-[var(--glass-gap,0.5em)] whitespace-nowrap">{{word}}</span>
   </span>
 </span>
 <span v-else :class="['relative grid items-center overflow-hidden [interpolate-size:numeric-only] transition-[width]',motion]" :style="{width:dims?(shown?dims.word:dims.icon)+'px':undefined}">
   <span :aria-hidden="!shown" :class="['col-start-1 row-start-1 block transition-opacity',motion,!dims&&!shown&&'w-0']" :style="{opacity:shown?1:0}"><span ref="text" class="block w-max whitespace-nowrap">{{word}}</span></span>
   <span ref="mark" :aria-hidden="shown" :class="['col-start-1 row-start-1 flex w-max items-center justify-self-start transition-opacity',motion]" :style="{opacity:shown?0:1}"><slot /></span>
 </span>
</template>
