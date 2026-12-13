<script setup lang="ts">
import { computed, onMounted, onScopeDispose, shallowRef } from 'vue'
import Rivets from './Rivets.vue'
import { UI } from './ui'
const props=defineProps<{locale:'en'|'tr'}>()
const copy=computed(()=>UI[props.locale].band)
const band=shallowRef<HTMLAnchorElement>(), seen=shallowRef(true)
const layers=[.5,1,2,4,8]
let observer:IntersectionObserver|undefined
onMounted(()=>{
 if(!band.value)return
 observer=new IntersectionObserver(([entry])=>seen.value=entry.isIntersecting)
 observer.observe(band.value)
})
onScopeDispose(()=>observer?.disconnect())
function edge(side:'left'|'right',blur:number,index:number){
 const stop=(val:number,i:number)=>`rgb(0 0 0 / ${val}) ${(index+i)*100/6}%`
 const mask=`linear-gradient(${side==='left'?270:90}deg, ${[0,1,1,0].map(stop).join(', ')})`
 return {maskImage:mask,WebkitMaskImage:mask,backdropFilter:`blur(${blur}px)`}
}
</script>
<template>
 <div class="relative z-[41] border-b border-rail">
  <div class="relative mx-auto w-[calc(100%-2rem)] max-w-[1320px] sm:w-[calc(100%-3rem)] border-x border-rail">
   <Rivets :at="['bl','br']"/>
   <a ref="band" href="https://ihh.org.tr/en/donate/palestine-gaza" rel="noreferrer" target="_blank" data-sweep-above
    class="band relative flex h-(--band) items-center overflow-hidden text-caption font-medium whitespace-nowrap text-foreground -outline-offset-2 [--edge:3rem] sm:[--edge:5rem]">
    <span class="sr-only">{{copy.label}}</span>
    <span aria-hidden="true" class="band-window flex w-full overflow-hidden">
     <span class="band-track flex w-max min-w-[200%] shrink-0" :style="{animationPlayState:seen?undefined:'paused'}">
      <span v-for="half in 2" :key="half" class="flex flex-[1_0_auto] items-center justify-around">
       <span v-for="i in 12" :key="i" class="flex shrink-0 items-center"><span class="px-4">{{copy.text}}</span><i class="size-1 shrink-0 rounded-full bg-faint"/></span>
      </span>
     </span>
    </span>
    <span aria-hidden="true" class="band-still w-full items-center justify-center">{{copy.text}}</span>
    <span v-for="side in (['left','right'] as const)" :key="side" aria-hidden="true"
      :class="['band-blur pointer-events-none absolute inset-y-0 w-(--edge)',side==='left'?'left-0':'right-0']">
      <span v-for="(blur,i) in layers" :key="blur" class="absolute inset-0" :style="edge(side,blur,i)" />
    </span>
   </a>
  </div>
 </div>
</template>
