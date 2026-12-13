<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, watch } from 'vue'
import GlassButton from './GlassButton.vue'
import GlassTabs from './GlassTabs.vue'
const model=defineModel<number>({default:0})
const props=withDefaults(defineProps<{slides:{id:string;title:string;description?:string;color?:string}[];orientation?:'horizontal'|'vertical';height?:string;slideSize?:string;autoplay?:boolean;interval?:number;fade?:boolean;bend?:boolean;loop?:boolean}>(),
 {orientation:'horizontal',height:'20rem',slideSize:'80%',interval:5000,loop:true})
const viewport=shallowRef<HTMLDivElement>(), playing=shallowRef(props.autoplay===true), held=shallowRef(false)
const keys=computed(()=>props.slides.map((x,i)=>({value:String(i),label:String(i+1),'aria-label':x.title})))
const selection=computed({get:()=>String(model.value),set:(v)=>{if(v!==null)go(Number(v))}})
const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
const vertical=computed(()=>props.orientation==='vertical')
let scrollTimer:ReturnType<typeof setTimeout>|undefined, heldUntil=0
function go(i:number){
 const n=props.slides.length;if(!n)return
 const index=props.loop?((i%n)+n)%n:Math.min(n-1,Math.max(0,i))
 model.value=index
 heldUntil=performance.now()+650
 void nextTick(()=>{
  const el=viewport.value, slide=el?.children[index] as HTMLElement|undefined
  if(!el||!slide)return
  if(vertical.value)el.scrollTo({top:slide.offsetTop-(el.clientHeight-slide.offsetHeight)/2,behavior:reduced()?'instant':'smooth'})
  else el.scrollTo({left:slide.offsetLeft-(el.clientWidth-slide.offsetWidth)/2,behavior:reduced()?'instant':'smooth'})
 })
}
function scroll(){
 if(performance.now()<heldUntil)return
 clearTimeout(scrollTimer)
 scrollTimer=setTimeout(()=>{
  const el=viewport.value;if(!el)return
  const mid=vertical.value?el.scrollTop+el.clientHeight/2:el.scrollLeft+el.clientWidth/2
  let smallest=Infinity, nearest=model.value
  Array.from(el.children).forEach((node,i)=>{
   const one=node as HTMLElement
   const at=vertical.value?one.offsetTop+one.offsetHeight/2:one.offsetLeft+one.offsetWidth/2
   if(Math.abs(at-mid)<smallest){smallest=Math.abs(at-mid);nearest=i}
  })
  model.value=nearest
 },70)
}
function key(e:KeyboardEvent){
 if((e.target as HTMLElement)?.closest('button'))return
 const prev=vertical.value?'ArrowUp':'ArrowLeft', next=vertical.value?'ArrowDown':'ArrowRight'
 if(![prev,next,'Home','End'].includes(e.key))return
 e.preventDefault();go(e.key==='Home'?0:e.key==='End'?props.slides.length-1:model.value+(e.key===next?1:-1))
}
watch([playing, held, () => props.interval],([play,pause,ms],_,cleanup)=>{
 if(!play || pause || reduced())return
 const id=setInterval(()=>go(model.value+1),Math.max(1000,ms))
 cleanup(()=>clearInterval(id))
},{immediate:true})
onScopeDispose(()=>clearTimeout(scrollTimer))
</script>
<template>
 <section aria-roledescription="carousel" aria-label="Glass carousel" class="w-full" @pointerenter="held=true" @pointerleave="held=false">
  <div ref="viewport" tabindex="0" :class="['relative flex snap-mandatory gap-4 overflow-auto rounded-3xl [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-[#3291ff]',vertical?'snap-y flex-col':'snap-x flex-row']"
    :style="{height,paddingBlock:vertical?'calc((100% - '+slideSize+') / 2)':undefined,paddingInline:vertical?undefined:'calc((100% - '+slideSize+') / 2)'}" @scroll.passive="scroll" @keydown="key" @pointerdown="heldUntil=0">
    <article v-for="(item,i) in slides" :key="item.id" :aria-label="String(i+1)+' of '+slides.length" aria-roledescription="slide"
      :class="['relative flex shrink-0 snap-center flex-col justify-end overflow-hidden rounded-[28px] p-7 text-white transition-[scale,opacity] duration-300 motion-reduce:transition-none',fade&&model!==i&&'opacity-65',bend&&model!==i&&'scale-95']"
      :style="{flexBasis:slideSize,minHeight:vertical?'auto':'100%',background:item.color||'linear-gradient(135deg,#402986,#136ba5)'}">
      <slot :slide="item" :index="i"><h3 class="font-display text-3xl">{{item.title}}</h3><p class="mt-2 max-w-[40ch] text-sm text-white/80">{{item.description}}</p></slot>
    </article>
  </div>
  <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
    <GlassButton size="sm" aria-label="Previous slide" :disabled="!loop&&model===0" @click="go(model-1)">←</GlassButton>
    <GlassTabs v-model="selection" :options="keys" size="sm" aria-label="Slides" />
    <GlassButton size="sm" aria-label="Next slide" :disabled="!loop&&model===slides.length-1" @click="go(model+1)">→</GlassButton>
    <GlassButton size="sm" :aria-label="playing?'Pause slide rotation':'Start slide rotation'" @click="playing=!playing">{{playing?'Ⅱ':'▶'}}</GlassButton>
  </div>
 </section>
</template>
