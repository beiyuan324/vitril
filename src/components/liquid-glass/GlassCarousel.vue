<script setup lang="ts">
import { computed, nextTick, onMounted, onScopeDispose, shallowRef, watch } from 'vue'
import GlassButton from './GlassButton.vue'
import GlassTabs from './GlassTabs.vue'
const model=defineModel<number>({default:0})
const props=withDefaults(defineProps<{slides:{id:string;title:string;description?:string;color?:string}[];orientation?:'horizontal'|'vertical';height?:string;slideSize?:string;autoplay?:boolean;interval?:number;fade?:boolean;bend?:boolean;loop?:boolean}>(),
 {orientation:'horizontal',height:'20rem',slideSize:'80%',interval:5000,loop:true})
const viewport=shallowRef<HTMLDivElement>(), playing=shallowRef(props.autoplay===true), held=shallowRef(false)
const seen=shallowRef(false), pageVisible=shallowRef(true), dragging=shallowRef(false)
const reduced=shallowRef(false)
let motion:MediaQueryList|undefined
function onMotion(){
 reduced.value=!!motion?.matches
 if(reduced.value)playing.value=false
}
let observer:IntersectionObserver|undefined, ignoreUntil=0
let pointer:{id:number;from:number;scroll:number;last:number;at:number;speed:number;didMove:boolean}|undefined
function visibility(){pageVisible.value=!document.hidden}
// Keyboard users must not lose a slide while reading or operating its
// controls. Only the rotation button may restart after keyboard focus.
function stopForKeyboard(e:FocusEvent){
 if(playing.value&&e.target instanceof Element&&e.target.matches(':focus-visible'))playing.value=false
}
onMounted(()=>{
 visibility()
 if(typeof matchMedia==='function'){
  motion=matchMedia('(prefers-reduced-motion: reduce)')
  onMotion()
  motion.addEventListener('change',onMotion)
 }
 // The default first slide needs no measurement. Reading its offsets on
 // mount would force layout even inside a skipped content-visibility section.
 if(model.value!==0)syncSelection(true)
 document.addEventListener('visibilitychange',visibility)
 if(viewport.value){
  observer=new IntersectionObserver(([entry])=>seen.value=entry.isIntersecting,{threshold:.18})
  observer.observe(viewport.value)
 }
})
const keys=computed(()=>props.slides.map((x,i)=>({value:String(i),label:String(i+1),'aria-label':x.title})))
const selection=computed({get:()=>String(model.value),set:(v)=>{if(v!==null)go(Number(v))}})
const vertical=computed(()=>props.orientation==='vertical')
const controls=shallowRef<HTMLDivElement>()
// Capture local ownership before a patch removes the focused card or disables
// the button that just reached an endpoint. Leave valid or redirected focus alone.
watch([model,()=>props.slides.length,()=>props.slides[model.value]?.id,()=>props.loop],async()=>{
 const el=viewport.value,row=controls.value
 if(!el||!row)return
 const doc=el.ownerDocument, before=doc.activeElement
 if(!before||before===el)return
 const fromControls=row.contains(before)
 if(!fromControls&&!el.contains(before))return
 await nextTick()
 if(!el.isConnected||(before.isConnected&&!before.matches(':disabled,[data-slide-body][tabindex="-1"]')))return
 if(doc.activeElement!==doc.body&&doc.activeElement!==before)return
 const stop=fromControls?row.querySelector<HTMLElement>('[role="radio"][tabindex="0"]'):null
 ;(stop??el).focus({preventScroll:true})
})
let scrollTimer:ReturnType<typeof setTimeout>|undefined, turnStarted=-Infinity, turnSize=0
// A drag or native pan can move the viewport before a controlled parent
// accepts the change. A veto must restore the committed page, not emit it
// again when scroll snapping settles.
function request(index:number){
 const previous=model.value
 if(previous===index)return
 model.value=index
 void nextTick(()=>{
  if(viewport.value&&!pointer&&!touch&&model.value===previous)syncSelection(true)
 })
}
function go(i:number){
 const n=props.slides.length;if(!n)return
 const index=props.loop?((i%n)+n)%n:Math.min(n-1,Math.max(0,i))
 if(index!==model.value)request(index)
 else void nextTick(()=>syncSelection())
}
// Native scrolling takes over immediately, even in the middle of a smooth
// programmatic turn. Do not let an old debounced scroll undo a newer turn.
function interrupt(){
 settling=undefined
 turnStarted=-Infinity;turnSize=0
 clearTimeout(scrollTimer)
}
function syncSelection(instant=false){
 interrupt()
 const n=props.slides.length
 const index=n&&Number.isFinite(model.value)?Math.min(n-1,Math.max(0,Math.trunc(model.value))):0
 if(index!==model.value)model.value=index
 const el=viewport.value,slide=el?.children[index] as HTMLElement|undefined
 if(!el||!slide)return
 const behavior=instant||reduced.value?'instant':'smooth'
 const size=vertical.value?el.clientHeight:el.clientWidth
 if(behavior==='smooth'){turnStarted=performance.now();turnSize=size}
 if(vertical.value)el.scrollTo({left:0,top:slide.offsetTop-(size-slide.offsetHeight)/2,behavior})
 else el.scrollTo({top:0,left:slide.offsetLeft-(size-slide.offsetWidth)/2,behavior})
}
// The model is an index, not an ID. On reorder, prevent native scroll
// snapping from following the old card and writing its new index upstream.
watch([model,()=>props.slides.length,vertical,()=>props.height,()=>props.slideSize,()=>props.slides[model.value]?.id],
 ([i,n,axis,h,size,id],[oldI,oldN,oldAxis,oldH,oldSize,oldId])=>{
  const changed=n!==oldN||axis!==oldAxis||h!==oldH||size!==oldSize||(i===oldI&&id!==oldId)
  const p=pointer
  if(p){
   pointer=undefined
   dragging.value=false
   if(viewport.value?.hasPointerCapture(p.id))viewport.value.releasePointerCapture(p.id)
  }
  if(touch)touch.stale=true
  if(settling)settling='restore'
  else syncSelection(changed||!!p||!!touch)
 },{flush:'post'})
// Native panning cancels pointer events before the finger lifts. Touch
// events keep their original target, even after a card leaves the DOM.
let touch:{target:EventTarget;moved:boolean;stale:boolean}|undefined
let settling:'commit'|'restore'|undefined
function stopTouch(){
 touch?.target.removeEventListener('touchend',touchEnd)
 touch?.target.removeEventListener('touchcancel',touchEnd)
 touch=undefined
}
function touchStart(e:TouchEvent){
 if(e.touches.length!==1||!e.target)return
 stopTouch()
 touch={target:e.target,moved:false,stale:false}
 e.target.addEventListener('touchend',touchEnd,{passive:true})
 e.target.addEventListener('touchcancel',touchEnd,{passive:true})
}
function touchEnd(e:Event){
 if((e as TouchEvent).targetTouches.length)return
 const pan=touch
 stopTouch()
 if(!pan?.moved)return
 settling=pan.stale||e.type==='touchcancel'?'restore':'commit'
 scroll()
}
function scroll(){
 if(touch){touch.moved=true;return}
 if(pointer?.didMove||performance.now()<turnStarted+650)return
 clearTimeout(scrollTimer)
 // An apparently quiet pan can still snap again. Prefer native scrollend;
 // retain a fallback for browsers and cancelled pans that never emit it.
 scrollTimer=setTimeout(finishScroll,settling?300:70)
}
function settlePan(e:Event){
 if(settling){finishScroll();return}
 // A native smooth turn can finish at its old pixel target after reflow.
 // Only correct our own turn; pointer and wheel input interrupt it.
 const el=viewport.value
 if(!el||!turnSize||pointer||touch)return
 // An earlier instant scroll can deliver its queued end after a new smooth
 // turn has started. Compare like clocks; an absent timestamp is not stale.
 const stamp=e.timeStamp>=performance.timeOrigin?e.timeStamp-performance.timeOrigin:e.timeStamp
 if(stamp>0&&stamp<turnStarted)return
 const changed=(vertical.value?el.clientHeight:el.clientWidth)!==turnSize
 turnSize=0
 if(changed)syncSelection(true)
}
function finishScroll(){
  clearTimeout(scrollTimer)
  if(settling==='restore'){syncSelection(true);return}
  settling=undefined
  const el=viewport.value;if(!el)return
  const mid=vertical.value?el.scrollTop+el.clientHeight/2:el.scrollLeft+el.clientWidth/2
  let smallest=Infinity, nearest=model.value
  Array.from(el.children).forEach((node,i)=>{
   const one=node as HTMLElement
   const at=vertical.value?one.offsetTop+one.offsetHeight/2:one.offsetLeft+one.offsetWidth/2
   if(Math.abs(at-mid)<smallest){smallest=Math.abs(at-mid);nearest=i}
  })
  request(nearest)
}
function coordinate(e:PointerEvent){return vertical.value?e.clientY:e.clientX}
function startDrag(e:PointerEvent){
 interrupt()
 if(e.pointerType!=='mouse'||e.button!==0||pointer||e.target instanceof Element&&e.target.closest('button,a,input,select,textarea'))return
 const el=viewport.value
 if(!el)return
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
 if(e.type!=='pointerup'){go(model.value);return}
 ignoreUntil=performance.now()+250
 const current=vertical.value?el.scrollTop:el.scrollLeft
 const view=vertical.value?el.clientHeight:el.clientWidth
 const velocity=e.timeStamp-p.at<100?p.speed:0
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
const edgeSpace=computed(()=>{
 if(!vertical.value)return `max(0px,calc((100% - ${props.slideSize}) / 2))`
 const pct=props.slideSize.endsWith('%')?parseFloat(props.slideSize)/100:undefined
 return pct!==undefined ? `calc(${props.height} * ${Math.max(0,1-pct)/2})` : `max(0px,calc((${props.height} - ${props.slideSize}) / 2))`
})
function key(e:KeyboardEvent){
 if(e.target!==e.currentTarget||e.defaultPrevented||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return
 const rtl=!vertical.value && getComputedStyle(e.currentTarget as HTMLElement).direction==='rtl'
 const prev=vertical.value?'ArrowUp':rtl?'ArrowRight':'ArrowLeft'
 const next=vertical.value?'ArrowDown':rtl?'ArrowLeft':'ArrowRight'
 if(![prev,next,'Home','End'].includes(e.key))return
 e.preventDefault();go(e.key==='Home'?0:e.key==='End'?props.slides.length-1:model.value+(e.key===next?1:-1))
}
const atEnd=computed(()=>!props.loop&&model.value===props.slides.length-1)
watch([playing,held,seen,pageVisible,()=>props.interval,()=>props.slides.length,atEnd],([play,pause,visible,shown,ms,count,end],_,cleanup)=>{
 if(end){playing.value=false;return}
 if(!play||pause||!visible||!shown||count<2)return
 const id=setInterval(()=>go(model.value+1),Math.max(1000,ms))
 cleanup(()=>clearInterval(id))
},{immediate:true})
onScopeDispose(()=>{stopTouch();clearTimeout(scrollTimer);observer?.disconnect();motion?.removeEventListener('change',onMotion);if(typeof document!=='undefined')document.removeEventListener('visibilitychange',visibility)})
</script>
<template>
 <section aria-roledescription="carousel" aria-label="Glass carousel" class="w-full" @focusin="stopForKeyboard" @pointerenter="held=true" @pointerleave="held=false">
  <div ref="viewport" tabindex="0" :class="['relative flex snap-mandatory gap-4 overflow-auto rounded-3xl [scrollbar-width:none] focus-visible:ring-2 focus-visible:ring-[#3291ff]',vertical?'snap-y flex-col':'snap-x flex-row',dragging&&'!snap-none cursor-grabbing select-none']"
    :style="{height}" @scroll.passive="scroll" @scrollend.passive="settlePan" @touchstart.passive="touchStart" @wheel.passive="interrupt" @keydown="key" @pointerdown="startDrag" @pointermove="drag" @pointerup="release" @pointercancel="release" @lostpointercapture="release" @pointerleave="pointer && !dragging ? release($event) : undefined" @click.capture="blockFollowup">
    <article v-for="(item,i) in slides" :key="item.id" :aria-label="String(i+1)+' of '+slides.length" aria-roledescription="slide"
      :class="['relative flex shrink-0 snap-center flex-col justify-end overflow-hidden rounded-[28px] p-7 text-white transition-[scale,opacity] duration-300 motion-reduce:transition-none',fade&&model!==i&&'opacity-65',bend&&model!==i&&'scale-95']"
      :style="{flexBasis:slideSize,minHeight:vertical?'auto':'100%',
        [vertical?'marginBlockStart':'marginInlineStart']:i===0?edgeSpace:undefined,
        [vertical?'marginBlockEnd':'marginInlineEnd']:i===slides.length-1?edgeSpace:undefined,
        background:item.color||'linear-gradient(135deg,#402986,#136ba5)'}">
      <slot :slide="item" :index="i">
        <div data-slide-body class="min-h-0 overflow-y-auto wrap-anywhere focus-visible:outline-2 focus-visible:-outline-offset-2" :tabindex="model===i?0:-1">
          <h3 class="font-display text-3xl">{{item.title}}</h3>
          <p class="mt-2 max-w-[40ch] text-sm text-white/80">{{item.description}}</p>
        </div>
      </slot>
    </article>
  </div>
  <div ref="controls" class="mt-4 flex flex-wrap items-center justify-center gap-2">
    <GlassButton size="sm" aria-label="Previous slide" :disabled="slides.length<2||!loop&&model===0" @click="go(model-1)"><span :class="!vertical && 'rtl:rotate-180'">{{vertical?'↑':'←'}}</span></GlassButton>
    <GlassTabs v-model="selection" :options="keys" size="sm" aria-label="Slides" />
    <GlassButton size="sm" aria-label="Next slide" :disabled="slides.length<2||!loop&&model===slides.length-1" @click="go(model+1)"><span :class="!vertical && 'rtl:rotate-180'">{{vertical?'↓':'→'}}</span></GlassButton>
    <GlassButton size="sm" :aria-label="playing?'Pause slide rotation':'Start slide rotation'" :disabled="slides.length<2" @click="atEnd && go(0); playing=!playing">{{playing?'Ⅱ':'▶'}}</GlassButton>
  </div>
 </section>
</template>
