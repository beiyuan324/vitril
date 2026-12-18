<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { GlassLayer, useGlassTempo, type GlassMaterial, type GlassOptics } from './glass-layer'
import { getGlassEngine, stepSpring, type GlassTempo, type Spring } from './engine'
import GlassInput from './GlassInput.vue'
import { usesPerformanceGlass } from './render-budget'

export type SearchItem = {value:string;label:string;description?:string;keywords?:string[];disabled?:boolean}
export type SearchLayer = {value:string;label:string;items?:SearchItem[];search?:(query:string,signal:AbortSignal)=>Promise<SearchItem[]>}
type Row = {key:string;item:SearchItem;layer:SearchLayer;score:number}
const props = withDefaults(defineProps<{
 filterOnly?:boolean;clearLabel?:string;layers?:SearchLayer[];label:string;placeholder?:string;onAction?:(item:SearchItem,layer:SearchLayer)=>unknown;defaultLayer?:string|null;
 layersAfter?:number;arrive?:boolean;empty?:string;limit?:number;material?:GlassMaterial;tint?:number;blur?:number;optics?:GlassOptics;tempo?:GlassTempo
}>(), {layers:()=>[],layersAfter:2000,limit:50,material:'clear',tint:.74,blur:3.5,empty:'No results'})
const emit = defineEmits<{queryChange:[query:string];layerChange:[layer:string|null]}>()
const query = defineModel<string>({default:''})
const filter = shallowRef<InstanceType<typeof GlassInput>>()
function focus(options?:FocusOptions){
 if(props.filterOnly)filter.value?.focus(options)
 else field.value?.focus(options)
}
function clear(){
 const input=props.filterOnly ? filter.value?.input : field.value
 if(!query.value || !input || input.readOnly || input.matches(':disabled'))return false
 query.value=''
 return true
}
function filterEscape(e:KeyboardEvent){
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||e.shiftKey)return
 if(clear()){e.preventDefault();e.stopPropagation()}
}
defineExpose({focus,clear})
const layerValue = shallowRef<string|null>(props.defaultLayer ?? null)
const hovered = shallowRef(false), focused = shallowRef(false), rested = shallowRef(false), melting = shallowRef(false)
const pending = shallowRef<string|null>(null), highlighted = shallowRef<string|null>(null), waiting = shallowRef(0)
const actionFailed = shallowRef(false)
const failed = shallowRef(false), retry = shallowRef(0)
const remote = shallowRef<Record<string,SearchItem[]>>({})
const host = shallowRef<HTMLDivElement>(), clip = shallowRef<HTMLDivElement>(), body = shallowRef<HTMLDivElement>()
const field = shallowRef<HTMLInputElement>(), textRoom = shallowRef<HTMLDivElement>(), sizer = shallowRef<HTMLSpanElement>()
const width = shallowRef(0), bodyHeight = shallowRef(0), flow = shallowRef(0)
const listId=useId(), normalize=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').toLowerCase()
const selected=computed(()=>props.layers.find(x=>x.value===layerValue.value))
const targets=computed(()=>selected.value ? [selected.value] : props.layers)
// A filter never queries suggestion providers, even if layers are supplied.
// Switching modes also invalidates the previous remote request.
const looking=computed(()=>!props.filterOnly && (!!query.value || !!selected.value))
const term=computed(()=>normalize(query.value.trim()))
const loading=computed(()=>waiting.value>0)
const tempo=useGlassTempo(()=>props.tempo)
const performanceGlass=usesPerformanceGlass()
const surface=computed<GlassOptics>(()=>({outlineColor:'#000000',outlineAlpha:.13,outlineWidth:.85,inner:.25,reflection:.25,caustic:.25,rim:.75,mirror:.25,saturation:2,shadow:1.74,shadowSoftness:4.17,shadowOffset:1.82,shadowFlush:true,...props.optics}))
const rowClass='flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-1.5 outline-none select-none data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40 data-[highlighted]:bg-current/10 forced-colors:data-[highlighted]:[outline:2px_solid_Highlight] forced-colors:data-[highlighted]:-outline-offset-2 data-[pending]:opacity-60'
const focusStyle={
 opacity:'clamp(0, (var(--glass-drop-out, 1) - .7) / .29, 1)',
 scale:'calc(.4 + .6 * clamp(0, (var(--glass-drop-out, 1) - .7) / .29, 1))',
 filter:'blur(calc(7px * (1 - clamp(0, (var(--glass-drop-out, 1) - .7) / .29, 1))))',
}
function rank(item:SearchItem, typed:string) {
 if(!typed)return 1
 const label=normalize(item.label)
 if(label.startsWith(typed))return 5
 if(label.split(/[\s\-_./]+/).some(word=>word.startsWith(typed)))return 4
 if(label.includes(typed))return 3
 if(item.keywords?.some(k=>normalize(k).includes(typed)))return 2
 return 0
}
// A late remote answer does not change the local candidates or their scores.
const localRanks=computed(()=>{
 const typed=term.value
 return targets.value.map(layer=>{
  const local:Pick<Row,'item'|'score'>[]=[]
  for(const item of layer.items??[]){
   const score=rank(item,typed)
   if(score)local.push({item,score})
  }
  return {layer,local}
 })
})
const results = computed(()=>{
 const found:Row[]=[], answered=new Set<SearchLayer>(), seen=new Set<string>()
 if(!looking.value)return {rows:found,answered}
 for(const {layer,local} of localRanks.value){
  const sent=(remote.value[layer.value]??[]).map(item=>({item,score:Math.max(1,rank(item,term.value))}))
  for(const {item,score} of [...local,...sent]){
   const key=layer.value+':'+item.value
   if(!score||seen.has(key))continue
   seen.add(key);found.push({key,item,layer,score});answered.add(layer)
  }
 }
 return {rows:found.sort((a,b)=>b.score-a.score).slice(0,Math.max(1,props.limit)),answered}
})
const rows=computed(()=>results.value.rows)
// Remote matches can be inserted ahead of a result the user already chose
// with an arrow or pointer. Track that intent by key, not by rank.
const active=computed(()=>{
 const current=rows.value
 const i=highlighted.value===null?-1:current.findIndex(r=>r.key===highlighted.value&&!r.item.disabled)
 return i>=0?i:current.findIndex(r=>!r.item.disabled)
})
const chips=computed(()=>selected.value ? [] : props.layers.filter(l=>results.value.answered.has(l)))
const open=computed(()=>focused.value && looking.value)
const showResults=shallowRef(false)
const last = shallowRef<{rows:Row[];chips:SearchLayer[];root:boolean;empty:boolean;failed:boolean}>({rows:[],chips:[],root:true,empty:false,failed:false})
// Keep pending/settled remote responses for refocus. Don't rank an invisible
// list just to refresh its exit snapshot.
const visibleResults=computed(()=>open.value ? {rows:rows.value,chips:chips.value,root:!selected.value,failed:failed.value,empty:!failed.value&&!loading.value&&!rows.value.length} : null)
const shown=computed(()=>visibleResults.value??last.value)
const top=computed(()=>rows.value[active.value])
const completion=computed(()=>{
 if(!focused.value)return ''
 const best=top.value?.item.label,t=query.value
 return best && t && t.length<32 && best.length>t.length && normalize(best.slice(0,t.length))===normalize(t) ? best.slice(t.length) : ''
})
const droplets=computed(()=>{
 const fit=Math.min(4,Math.floor((width.value-120)/56))
 return props.layers.length>1 && fit>1 ? props.layers.slice(0,fit) : []
})
const waitable=computed(()=>(focused.value||hovered.value)&&!looking.value&&droplets.value.length>0)
const apart=computed(()=>waitable.value && rested.value)
watch([droplets,apart],([layers,visible])=>{
 const root=host.value, active=root?.ownerDocument.activeElement
 if(!active?.matches('.liquid-search-droplet')||active.parentElement!==root)return
 if(!visible||!layers.some(layer=>layer.value===active.getAttribute('data-layer')))field.value?.focus({preventScroll:true})
})
watch(waitable,(ok,_,clean)=>{
 rested.value=false
 if(ok){const id=setTimeout(()=>rested.value=true,Math.max(0,props.layersAfter));clean(()=>clearTimeout(id))}
},{immediate:true})
watch(apart,(out,was,clean)=>{
 if(out || !was){melting.value=false;return}
 melting.value=true
 const id=setTimeout(()=>melting.value=false,91)
 clean(()=>clearTimeout(id))
},{flush:'sync'})
watch([query,targets,looking,retry],([typed,current,searching],_,cleanup)=>{
 highlighted.value=null
 // Aborting a request does not remove already resolved rows. Never let
 // Enter select a previous query's answer while the new one is pending.
 remote.value={}
 failed.value=false
 if(!searching){waiting.value=0;return}
 const ctrl=new AbortController()
 cleanup(()=>ctrl.abort())
 const jobs=current.filter(l=>l.search)
 waiting.value=jobs.length
 for(const layer of jobs)void Promise.resolve().then(()=>layer.search!(typed,ctrl.signal))
  .then(result=>{if(!ctrl.signal.aborted)remote.value={...remote.value,[layer.value]:result}},()=>{if(!ctrl.signal.aborted)failed.value=true})
  .finally(()=>{if(!ctrl.signal.aborted)waiting.value--})
},{immediate:true})
watch(query,q=>emit('queryChange',q))
function reveal(){
 if(open.value&&active.value>=0)document.getElementById(listId+'-'+active.value)?.scrollIntoView({block:'nearest'})
}
watch([()=>focused.value?rows.value:null,query],([current,typed],[previous,before])=>{
 if(!current)return
 if(highlighted.value!==null&&current[active.value]?.key!==highlighted.value)highlighted.value=null
 if(typed!==before||current[active.value]?.key!==previous?.[active.value]?.key)reveal()
},{flush:'post'})
watch([host,body,textRoom,sizer],([h,b,r,s],_,cleanup)=>{
 if(!h)return
 // The absolute host spans the fixed-height field. Observing the host
 // itself would remeasure the list on every step of its height spring.
 const frame=h.parentElement??h
 const measure=(entries?:ResizeObserverEntry[])=>{
  const changed=(target?:Element)=>!entries||entries.some(entry=>entry.target===target)
  if(changed(frame))width.value=h.offsetWidth
  if(changed(b))bodyHeight.value=b?.offsetHeight??0
  if(changed(r)||changed(s)){
   const text=s?.offsetWidth??0
   flow.value=r&&s&&text>r.clientWidth+.5?text:0
  }
 }
 const observer=new ResizeObserver(measure)
 for(const el of [frame,b,r,s])if(el)observer.observe(el)
 measure()
 cleanup(()=>observer.disconnect())
},{flush:'post'})
function retrySearch(){
 field.value?.focus({preventScroll:true})
 retry.value++
}
function pick(value:string|null){
 layerValue.value=value;highlighted.value=null;emit('layerChange',value)
 field.value?.focus({preventScroll:true})
}
// A successful action may clear its own input, never a later edit (even
// when the user has dismissed and retyped the very same query).
let version=0
watch([query,layerValue,()=>props.filterOnly],()=>{version++;actionFailed.value=false},{flush:'sync'})
watch(()=>props.filterOnly,()=>{
 // Removing the focused branch doesn't guarantee a focusout event.
 focused.value=hovered.value=showResults.value=false
})
async function choose(i:number){
 const row=rows.value[i]
 if(!row || row.item.disabled || pending.value)return
 const submitted=version
 actionFailed.value=false
 pending.value=row.key
 try {
  await props.onAction?.(row.item,row.layer)
  if(submitted===version)query.value=''
 }
 catch { if(submitted===version)actionFailed.value=true }
 finally {pending.value=null}
}
function key(e:KeyboardEvent){
 // Preserve native text selection, word/caret motion and enclosing shortcuts.
 // Bare navigation keys still move through suggestions.
 if(e.defaultPrevented||e.isComposing||e.ctrlKey||e.altKey||e.metaKey
   ||e.shiftKey&&['Home','End','ArrowDown','ArrowUp','ArrowRight'].includes(e.key))return
 const input=e.currentTarget as HTMLInputElement
 const atEnd=input.selectionStart===query.value.length&&input.selectionEnd===query.value.length
 if(completion.value&&top.value&&((e.key==='Tab'&&!e.shiftKey)||(e.key==='ArrowRight'&&atEnd))){
  e.preventDefault();query.value=top.value.item.label;return
 }
 if(e.key==='Backspace'&&!query.value&&selected.value){e.preventDefault();pick(null);return}
 if(e.key==='Escape'&&looking.value){
  e.preventDefault();e.stopPropagation()
  if(query.value)query.value='';else pick(null)
  return
 }
 if(!open.value)return
 if(e.key==='Enter'){e.preventDefault();void choose(active.value);return}
 if(active.value<0||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
 e.preventDefault()
 const n=rows.value.length
 const step=e.key==='ArrowUp'||e.key==='End'?-1:1
 let i=e.key==='Home'?-1:e.key==='End'?0:active.value
 for(let attempts=0;attempts<n;attempts++){
  i=(i+step+n)%n
  if(rows.value[i].item.disabled)continue
  highlighted.value=rows.value[i].key
  void nextTick(reveal)
  break
 }
}
function focusGlass(e:PointerEvent){
 if(e.target instanceof Element && e.target.closest('button,input,[role=option]'))return
 e.preventDefault();field.value?.focus({preventScroll:true})
}
const height:Spring={x:48,v:0}
let stopMotion:(()=>void)|undefined
function resize(){
 stopMotion?.()
 const el=host.value, inside=clip.value
 if(!el||!inside)return
 const opening=open.value&&!melting.value
 const goal=48+(opening?bodyHeight.value:0)
 function land(){
  height.x=goal;height.v=0
  el!.style.height=inside!.style.height=goal+'px'
  el!.dispatchEvent(new Event('glass-measure'))
  if(!open.value)showResults.value=false
 }
 // An exiting list must not obscure the next control after a Tab or blur.
 if(!focused.value || matchMedia('(prefers-reduced-motion: reduce)').matches || opening&&Math.abs(height.v)<.5&&height.x>48.5){land();return}
 const quick=tempo.value==='quick'
 const mass=quick?1:opening?7:4, stiffness=quick?(opening?545:841):(opening?586:307), damping=quick?(opening?47:58):132
 const spring={omega:Math.sqrt(stiffness/mass),zeta:damping/(2*Math.sqrt(stiffness*mass))}
 // Slow optical frames otherwise inherit the engine's 33ms draw cap:
 // opening or dismissing a results list can take many seconds.
 // Catch up only when animating that list, with the same bound as CSS
 // mode. Leave the renderer, quick motion and idle spheres unchanged.
 const catchUp=(opening||!open.value&&showResults.value)&&!performanceGlass&&!quick
 const maxStep=(performanceGlass||catchUp)&&!quick?1/15:1/30
 let lastHeightFrame=0
 const advance=(dt:number)=>{
  if(catchUp){
   const now=performance.now()
   if(lastHeightFrame&&!document.hidden)dt=Math.max(dt,(now-lastHeightFrame)/1000)
   lastHeightFrame=now
  }
  const moving=stepSpring(height,goal,spring,Math.min(maxStep,dt))
  if(!moving){land();return false}
  inside.style.height=el.style.height
  el.style.height=Math.max(40.8,height.x).toFixed(2)+'px'
  el.dispatchEvent(new Event('glass-measure'))
  return true
 }
 const engine=getGlassEngine()
 if(engine){stopMotion=engine.drive(advance);return}
 let raf=0,previous=0
 const step=(now:number)=>{const dt=previous?(now-previous)/1000:1/60;previous=now;if(advance(dt))raf=requestAnimationFrame(step)}
 raf=requestAnimationFrame(step);stopMotion=()=>cancelAnimationFrame(raf)
}
watch(visibleResults,results=>{
 if(results){showResults.value=true;last.value=results}
},{flush:'pre',immediate:true})
watch([host,clip,open,melting,bodyHeight,tempo,focused],resize,{flush:'post'})
onScopeDispose(()=>stopMotion?.())
</script>

<template>
 <GlassInput v-if="filterOnly" ref="filter" v-model="query" type="search" clearable :clear-label="clearLabel" :aria-label="label"
   :placeholder="placeholder" :material="material" :tint="tint" :blur="blur" @keydown.esc="filterEscape">
  <template #start><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="size-4"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg></template>
 </GlassInput>
 <div v-else :data-glass-arrive="arrive?'':undefined"
  :class="['liquid-search relative h-[48px] w-80 max-w-full',showResults&&'z-20']"
  @pointerenter="hovered=$event.pointerType==='mouse'" @pointerleave="hovered=false"
  @focusin="focused=true" @focusout="focused=Boolean(($event.currentTarget as Element).contains($event.relatedTarget as Node))">
  <!-- Match the 48px resting height and 56px layer step. Keep the outer
      width and user-facing label sizes relative to the reader's type. -->
  <div ref="host" data-glass-host :data-glass-tempo="tempo" :data-state="open?'open':'closed'"
   :class="['absolute inset-x-0 top-0 h-12 [--spacing:4px] cursor-text rounded-[24px] text-[16px] has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-[#3291ff]',
     material==='clear'&&['border border-black/10 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
      showResults&&performanceGlass?'bg-white/97 dark:bg-neutral-900/97':'bg-white/70 dark:bg-neutral-900/70']]"
   @pointerdown="focusGlass">
   <GlassLayer :material="material" :tint="tint" :blur="blur" :swell="false" :rest-height="48" :droplet="apart?'apart':'merged'" :optics="surface" />
   <div ref="clip" class="relative h-12 overflow-hidden rounded-[inherit]">
    <div class="flex h-12 items-center gap-2 px-4 transition-[padding-right] ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none"
      :style="{paddingRight:apart?(droplets.length*56+16)+'px':'16px',transitionDuration:tempo==='quick'?(apart?'250ms':'200ms'):(apart?'500ms':'248ms')}">
     <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="size-[18px] shrink-0 opacity-60" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
     <button v-if="selected" type="button" :title="selected.label" :aria-pressed="true" class="inline-flex h-7 max-w-[40%] shrink-0 items-center gap-1.5 rounded-full bg-current/10 px-2.5 text-[13px]" @click="pick(null)"><slot name="icon" :layer="selected" /><span class="truncate">{{selected.label}}</span></button>
     <div ref="textRoom" class="relative h-full min-w-0 flex-1">
      <input ref="field" v-model="query" role="combobox" :aria-label="label" :aria-expanded="open" :aria-controls="listId"
       :aria-activedescendant="open&&active>=0?listId+'-'+active:undefined" aria-autocomplete="both" :placeholder="placeholder" :title="flow && !query ? placeholder : undefined"
       :aria-busy="Boolean(pending)||loading" autocomplete="off" autocorrect="off" :spellcheck="false" enterkeyhint="search"
       class="relative h-full w-full bg-transparent font-medium outline-none placeholder:text-transparent forced-colors:placeholder:[color:CanvasText]" @keydown="key"/>
      <span v-if="placeholder" aria-hidden="true" :class="['pointer-events-none absolute inset-0 flex items-center overflow-hidden whitespace-pre text-current/65 dark:text-current/50 forced-colors:invisible',flow&&!query&&'liquid-search-flow-mask']">
       <span ref="sizer" class="invisible absolute">{{placeholder}}</span>
       <template v-if="!query">
        <span v-if="flow" data-glass-marquee class="flex w-max" :style="{'--glass-marquee-duration':((flow+40)/44).toFixed(2)+'s'}">
          <span class="pr-10">{{placeholder}}</span><span class="pr-10">{{placeholder}}</span>
        </span>
        <template v-else>{{placeholder}}</template>
       </template>
      </span>
      <span v-if="completion" aria-hidden="true" class="pointer-events-none absolute inset-0 flex items-center overflow-hidden font-medium whitespace-pre">
       <span class="invisible">{{query}}</span><span class="rounded-[5px] bg-current/15">{{completion}}</span><span v-if="top" class="truncate font-normal opacity-50"> — {{top.layer.label}}</span>
      </span>
     </div>
     <span v-if="open&&top&&!melting" :key="top.key" aria-hidden="true" class="grid size-6 shrink-0 place-items-center"><slot name="icon" :layer="top.layer" :item="top.item" /></span>
    </div>
    <div v-if="showResults" ref="body" :aria-hidden="!open||undefined" :inert="!open">
     <div aria-hidden="true" class="mx-4 h-px bg-current/10"/>
     <div v-if="shown.chips.length>1" class="flex gap-1.5 overflow-x-auto px-3 pt-2.5 [scrollbar-width:none]">
      <button v-for="layer in shown.chips" :key="layer.value" data-glass-pick type="button" :aria-pressed="false"
        class="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-current/10 px-2.5 text-[13px] hover:bg-current/15 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#2078df] dark:focus-visible:outline-[#3291FF]"
        @click="pick(layer.value)"><slot name="icon" :layer="layer" />{{layer.label}}</button>
     </div>
     <div v-if="open && loading" role="status" class="px-3 py-2 text-center text-sm wrap-anywhere"><slot name="loading">Searching…</slot></div>
     <div v-if="actionFailed" role="alert" class="px-3 py-2 text-center text-sm wrap-anywhere"><slot name="action-error">Action failed. Select a result to try again.</slot></div>
     <div v-if="shown.failed" class="flex flex-wrap items-center justify-center gap-2 px-3 py-2 text-sm wrap-anywhere">
      <span role="status"><slot name="error">Could not load all results.</slot></span>
      <button type="button" class="cursor-pointer rounded-full bg-current/10 px-3 py-1 focus-visible:outline-2" @click="retrySearch"><slot name="retry">Retry</slot></button>
     </div>
     <!-- The input owns option focus via aria-activedescendant. Do not
          add a browser-dependent Tab stop when the list becomes scrollable. -->
     <div :id="listId" role="listbox" tabindex="-1" class="max-h-[min(20rem,60vh)] overflow-y-auto overscroll-contain p-1.5">
      <div v-for="(row,i) in shown.rows" :id="listId+'-'+i" :key="row.key" role="option" :aria-selected="i===active" :aria-disabled="row.item.disabled||undefined"
       data-glass-item :data-highlighted="i===active?'':undefined" :data-disabled="row.item.disabled?'':undefined" :data-pending="pending===row.key?'':undefined"
       :class="rowClass" @pointermove="!row.item.disabled && (highlighted=row.key)" @mousedown.prevent @click="choose(i)">
       <span aria-hidden="true" class="grid size-7 shrink-0 place-items-center max-[20rem]:empty:hidden"><slot name="icon" :layer="row.layer" :item="row.item" /></span>
       <span class="min-w-0 flex-1"><span :title="row.item.label" class="block truncate wrap-anywhere text-[15px] leading-5 font-medium" :class="highlighted===row.key && 'whitespace-normal!'">{{row.item.label}}</span>
        <span v-if="row.item.description" class="block wrap-anywhere text-xs leading-[1rem] opacity-60">{{row.item.description}}</span></span>
       <span v-if="shown.root" :title="row.layer.label" class="max-w-[35%] shrink-0 wrap-anywhere pr-1 text-xs opacity-50">{{row.layer.label}}</span>
      </div>
      <div v-if="shown.empty" role="status" class="px-4 py-6 text-center text-sm opacity-60"><slot name="empty">{{empty}}</slot></div>
     </div>
    </div>
   </div>
   <button v-for="(l,i) in droplets" :key="l.value" type="button" data-glass-drop :data-layer="l.value" :aria-label="l.label" :title="l.label" :tabindex="apart?0:-1" :aria-hidden="!apart||undefined"
     :class="['liquid-search-droplet absolute top-0 grid size-12 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-[#3291ff]',!apart&&'pointer-events-none']"
     :data-apart="apart?'':undefined" :style="{right:(droplets.length-1-i)*56+'px',translate:'var(--glass-drop-x, 0px) 0',scale:'var(--glass-drop-size, 1)'}" @click="pick(l.value)">
    <span aria-hidden="true" data-glass-fallback class="absolute inset-0 -z-10 rounded-full border border-black/10 bg-white/70 backdrop-blur-md dark:bg-neutral-900/70" />
    <span aria-hidden="true" class="grid place-items-center" :style="focusStyle"><slot name="icon" :layer="l">{{l.label[0]}}</slot></span>
   </button>
  </div>
 </div>
</template>
<style>
.glass-input-field input[type="search"]::-webkit-search-cancel-button{display:none}
@media (any-pointer:coarse){.liquid-search [role=option] .truncate{white-space:normal}}
.liquid-search[data-glass-arrive]{animation:liquid-search-in 149ms cubic-bezier(.2,.9,.3,1.12)}
@keyframes liquid-search-in{from{opacity:0;scale:1.1;filter:blur(4px)}}
.liquid-search-flow-mask{mask-image:linear-gradient(to right,transparent,#000 14px,#000 calc(100% - 14px),transparent)}
:root:not([data-glass-profile=optical]) .liquid-search-flow-mask { mask-image:none }
:root:not([data-glass-profile=optical]) .liquid-search-flow-mask [data-glass-marquee] { width:100%; min-width:0 }
:root:not([data-glass-profile=optical]) .liquid-search-flow-mask [data-glass-marquee] > :first-child { overflow:hidden; text-overflow:ellipsis; padding:0 }
:root:not([data-glass-profile=optical]) .liquid-search-flow-mask [data-glass-marquee] > :last-child { display:none }
[data-glass-host]:not([data-glass-ready])>.liquid-search-droplet:not([data-apart]){opacity:0}
@media(prefers-reduced-motion:reduce){.liquid-search[data-glass-arrive]{animation:none}}
</style>
