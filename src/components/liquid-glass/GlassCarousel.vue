<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import GlassButton from './GlassButton.vue'
import GlassTabs from './GlassTabs.vue'
const model=defineModel<number>({default:0})
const props=withDefaults(defineProps<{slides:{id:string;title:string;description?:string;color?:string}[];orientation?:'horizontal'|'vertical';height?:string;slideSize?:string;autoplay?:boolean;interval?:number;fade?:boolean;bend?:boolean;loop?:boolean}>(),
 {orientation:'horizontal',height:'20rem',slideSize:'80%',interval:5000,loop:true})
const viewport=shallowRef<HTMLDivElement>(), playing=shallowRef(props.autoplay===true), held=shallowRef(false)
const seen=shallowRef(false), pageVisible=shallowRef(true), dragging=shallowRef(false)
let observer:IntersectionObserver|undefined, ignoreUntil=0
let pointer:{id:number;from:number;scroll:number;last:number;at:number;speed:number;didMove:boolean}|undefined
function visibility(){pageVisible.value=!document.hidden}
onMounted(()=>{
 visibility()
 document.addEventListener('visibilitychange',visibility)
 if(viewport.value){
  observer=new IntersectionObserver(([entry])=>seen.value=entry.isIntersecting,{threshold:.18})
  observer.observe(viewport.value)
 }
})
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
 if(pointer?.didMove||performance.now()<heldUntil)return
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
function coordinate(e:PointerEvent){return vertical.value?e.clientY:e.clientX}
function startDrag(e:PointerEvent){
 if(e.pointerType!=='mouse'||e.button!==0||pointer||e.target instanceof Element&&e.target.closest('button,a,input,select,textarea'))return
 const el=viewport.value
 if(!el)return
 heldUntil=0
 const x=coordinate(e)
 pointer={id:e.pointerId,from:x,scroll:vertical.value?el.scrollTop:el.scrollLeft,last:x,at:e.timeStamp,speed:0,didMove:false}
}
function drag(e:PointerEvent){
 const p=pointer, el=viewport.value
 if(!p||!el||e.pointerId!==p.id)return
 const x=coordinate(e),dx=x-p.from
 if(!p.didMove&&Math.abs(dx)<4)return
 if(!p.didMove){
  p.didMove=true;dragging.value=true
  try{el.setPointerCapture(e.pointerId)}catch{}
 }
 const dt=e.timeStamp-p.at
 if(dt>0)p.speed=.65*p.speed+.35*(p.last-x)/dt
 p.last=x;p.at=e.timeStamp
 const next=p.scroll-dx
 if(vertical.value)el.scrollTop=next;else el.scrollLeft=next
 e.preventDefault()
}
function release(e:PointerEvent){
 const p=pointer, el=viewport.value
 if(!p||!el||e.pointerId!==p.id)return
 pointer=undefined;dragging.value=false
 if(!p.didMove)return
 ignoreUntil=performance.now()+250
 const current=vertical.value?el.scrollTop:el.scrollLeft
 const view=vertical.value?el.clientHeight:el.clientWidth
 const velocity=e.type==='pointerup'&&e.timeStamp-p.at<100?p.speed:0
 let nearest=model.value, distance=Infinity
 const aim=current+Math.max(-view,Math.min(view,velocity*145))+view/2
 for(const [i,node] of Array.from(el.children).entries()){
  const slide=node as HTMLElement
  const at=vertical.value?slide.offsetTop+slide.offsetHeight/2:slide.offsetLeft+slide.offsetWidth/2
  if(Math.abs(at-aim)<distance){distance=Math.abs(at-aim);nearest=i}
 }
 go(nearest)
}
function blockFollowup(e:MouseEvent){
 if(performance.now()<ignoreUntil){e.preventDefault();e.stopImmediatePropagation()}
}
const verticalPad=computed(()=>{
 if(!vertical.value)return undefined
 const pct=props.slideSize.endsWith('%')?parseFloat(props.slideSize)/100:undefined
 return pct!==undefined ? `calc(${props.height} * ${Math.max(0,1-pct)/2})` : `max(0px,calc((${props.height} - ${props.slideSize}) / 2))`
})
function key(e:KeyboardEvent){
 if((e.target as HTMLElement)?.closest('button'))return
 const prev=vertical.value?'ArrowUp':'ArrowLeft', next=vertical.value?'ArrowDown':'ArrowRight'
 if(![prev,next,'Home','End'].includes(e.key))return
 e.preventDefault();go(e.key==='Home'?0:e.key==='End'?props.slides.length-1:model.value+(e.key===next?1:-1))
}
watch([playing, held, seen, pageVisible, () => props.interval],([play,pause,visible,shown,ms],_,cleanup)=>{
 if(!play || pause || !visible || !shown || reduced())return
 const id=setInterval(()=>go(model.value+1),Math.max(1000,ms))
 cleanup(()=>clearInterval(id))
},{immediate:true})
onScopeDispose(()=>{clearTimeout(scrollTimer);observer?.disconnect();if(typeof document!=='undefined')document.removeEventListener('visibilitychange',visibility)})
</script>
<template>
 <section aria-roledescription="carousel" aria-label="Glass carousel" class="w-full" @pointerenter="held=true" @pointerleave="held=false">
  <div ref="viewport" tabindex="0" :class="['relative flex snap-mandatory gap-4 overflow-auto rounded-3xl [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-[#3291ff]',vertical?'snap-y flex-col':'snap-x flex-row',dragging&&'!snap-none cursor-grabbing select-none']"
    :style="{height,paddingBlock:verticalPad,paddingInline:vertical?undefined:'calc((100% - '+slideSize+') / 2)'}" @scroll.passive="scroll" @keydown="key" @pointerdown="startDrag" @pointermove="drag" @pointerup="release" @pointercancel="release" @pointerleave="pointer && !dragging ? release($event) : undefined" @click.capture="blockFollowup">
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
