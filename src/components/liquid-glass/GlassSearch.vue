<script setup lang="ts">
import { computed, nextTick, onScopeDispose, shallowRef, useId, watch } from 'vue'
import { GlassLayer, useGlassTempo, type GlassMaterial, type GlassOptics } from './glass-layer'
import { getGlassEngine, stepSpring, type GlassTempo, type Spring } from './engine'
export type SearchItem={value:string;label:string;keywords?:string[];disabled?:boolean}
export type SearchLayer={value:string;label:string;items?:SearchItem[];search?:(query:string,signal:AbortSignal)=>Promise<SearchItem[]>}
const props=withDefaults(defineProps<{
 layers:SearchLayer[];label:string;placeholder?:string;onAction?:(item:SearchItem,layer:SearchLayer)=>unknown;defaultLayer?:string|null;
 layersAfter?:number;empty?:string;limit?:number;material?:GlassMaterial;tint?:number;blur?:number;optics?:GlassOptics;tempo?:GlassTempo
}>(),{layersAfter:2000,limit:50,material:'clear',tint:.74,blur:3.5,empty:'No results'})
const emit=defineEmits<{queryChange:[query:string];layerChange:[layer:string|null]}>()
const query=shallowRef(''), layerValue=shallowRef<string|null>(props.defaultLayer ?? null), hot=shallowRef(false), focused=shallowRef(false)
const apart=shallowRef(false), pending=shallowRef(false), dismissed=shallowRef(false), active=shallowRef(0)
const remote=shallowRef<Record<string,SearchItem[]>>({}), loading=shallowRef(false)
const host=shallowRef<HTMLDivElement>(), body=shallowRef<HTMLDivElement>(), field=shallowRef<HTMLInputElement>()
const listId=useId(), normalize=(s:string)=>s.trim().normalize('NFD').replace(/\p{Diacritic}/gu,'').toLocaleLowerCase()
const selected=computed(()=>props.layers.find(x=>x.value===layerValue.value))
const targets=computed(()=>selected.value ? [selected.value] : props.layers)
const term=computed(()=>normalize(query.value))
const open=computed(()=>!!term.value && !dismissed.value)
const showResults=shallowRef(false)
const layers=computed(()=>props.layers.slice(0,4))
const tempo=useGlassTempo(()=>props.tempo)
const surface=computed<GlassOptics>(()=>({outlineColor:'#000000',outlineAlpha:.13,outlineWidth:.85,inner:.25,reflection:.25,caustic:.25,rim:.75,mirror:.25,saturation:2,shadow:1.74,shadowSoftness:4.17,shadowOffset:1.82,shadowFlush:true,...props.optics}))
function rank(label:string, words:string[]=[]){
  const q=term.value,l=normalize(label)
  if(l===q)return 4
  if(l.startsWith(q))return 3
  if(l.includes(q))return 2
  return words.some(k=>normalize(k).includes(q)) ? 1 : 0
}
const rows=computed(()=>targets.value.flatMap(layer=>{
  const seen=new Set<string>()
  const primary=(layer.items??[]).map(item=>({layer,item,score:rank(item.label,item.keywords),key:layer.value+':'+item.value})).filter(x=>{if(!x.score)return false;seen.add(x.item.value);return true})
  return primary.concat((remote.value[layer.value]??[]).filter(i=>!seen.has(i.value)).map(item=>({layer,item,score:rank(item.label,item.keywords),key:layer.value+':'+item.value})))
}).sort((a,b)=>b.score-a.score).slice(0,props.limit))
watch([term,targets], ([q,current],_,cleanup)=>{
  remote.value={};active.value=0
  const ctrl=new AbortController()
  cleanup(()=>ctrl.abort())
  const jobs=q ? current.filter(x=>x.search) : []
  loading.value=jobs.length>0
  const requests=jobs.map(x=>Promise.resolve().then(()=>x.search!(query.value,ctrl.signal)).then(result=>{
    if(!ctrl.signal.aborted) remote.value={...remote.value,[x.value]:result}
  }))
  if(requests.length) void Promise.allSettled(requests).then(()=>{if(!ctrl.signal.aborted) loading.value=false})
},{flush:'post'})
watch([hot,focused,term,layerValue],([over,focus,q,layer],_,cleanup)=>{
  if(q || layer || (!over&&!focus)){apart.value=false;return}
  const id=setTimeout(()=>apart.value=true,props.layersAfter);cleanup(()=>clearTimeout(id))
})
watch(query,(q)=>{dismissed.value=false;emit('queryChange',q)})
function pick(value:string|null){layerValue.value=value;apart.value=false;active.value=0;emit('layerChange',value);field.value?.focus()}
async function choose(i:number){
  const row=rows.value[i]
  if(!row || row.item.disabled || pending.value)return
  pending.value=true
  try {await props.onAction?.(row.item,row.layer); query.value=''} finally {pending.value=false}
}
function key(e:KeyboardEvent){
  if(e.key==='Escape'){dismissed.value=true;return}
  if(!open.value)return
  if(e.key==='Enter'){e.preventDefault();void choose(active.value);return}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return
  e.preventDefault()
  const n=rows.value.length
  for(let attempts=0;attempts<n;attempts++){
    active.value=(active.value+(e.key==='ArrowDown'?1:-1)+n)%n
    if(!rows.value[active.value]?.item.disabled)break
  }
  void nextTick(()=>document.getElementById(listId+'-'+active.value)?.scrollIntoView({block:'nearest'}))
}
const motion:Spring={x:48,v:0}
let stopMotion:undefined|(()=>void)
function resize(){
  stopMotion?.()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const tick=(dt:number)=>{
    const el=host.value;if(!el)return false
    const goal=open.value ? 48+(body.value?.scrollHeight ?? 0) : 48
    const quick=tempo.value==='quick', opening=open.value
    const mass=quick?1:opening?7:4, stiffness=quick?(opening?545:841):(opening?586:307), damping=quick?(opening?47:58):132
    const moving=!reduced && stepSpring(motion,goal,{omega:Math.sqrt(stiffness/mass),zeta:damping/(2*Math.sqrt(stiffness*mass))},Math.min(.032,dt))
    if(reduced)motion.x=goal
    el.style.height=Math.max(48,motion.x).toFixed(2)+'px'
    el.dispatchEvent(new Event('glass-measure'))
    if(!moving && !open.value)showResults.value=false
    return moving
  }
  if(reduced){tick(.016);return}
  const engine=getGlassEngine()
  if(engine){stopMotion=engine.drive(tick);return}
  let raf=0, last=performance.now()
  const step=(now:number)=>{const active=tick((now-last)/1000);last=now;if(active)raf=requestAnimationFrame(step)}
  raf=requestAnimationFrame(step);stopMotion=()=>cancelAnimationFrame(raf)
}
watch([open,rows,loading,tempo],async()=>{if(open.value)showResults.value=true;await nextTick();resize()},{flush:'post'})
onScopeDispose(()=>stopMotion?.())
</script>
<template>
  <div ref="host" data-glass-host :data-glass-tempo="tempo" :class="['relative w-96 max-w-full rounded-[24px] text-[16px] outline-none',material==='clear'&&'border border-black/10 bg-white/70 text-neutral-900 backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70 dark:text-white']"
    style="height:48px" @pointerenter="hot=true" @pointerleave="hot=false" @focusin="focused=true" @focusout="focused=Boolean(($event.currentTarget as Element).contains($event.relatedTarget as Node))">
    <GlassLayer :material="material" :tint="tint" :blur="blur" :swell="false" :rest-height="48" :droplet="apart ? 'apart' : 'merged'" :optics="surface" />
    <div class="relative h-full overflow-hidden rounded-[inherit]">
      <div class="flex h-12 items-center gap-2 px-4" :style="{paddingRight:apart ? (layers.length*56+16)+'px' : undefined}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="size-5 shrink-0 opacity-60" aria-hidden="true"><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></svg>
        <button v-if="selected" type="button" :aria-pressed="true" class="rounded-full bg-current/10 px-2 py-1 text-xs" @click="pick(null)">{{selected.label}}</button>
        <input ref="field" v-model="query" role="combobox" :aria-label="label" :aria-expanded="open" :aria-controls="listId" :aria-activedescendant="open && rows.length ? listId+'-'+active : undefined" aria-autocomplete="list"
          :placeholder="placeholder" :aria-busy="pending || loading" autocomplete="off" enterkeyhint="search" class="h-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-current/50"
          @keydown="key" />
      </div>
      <div v-if="showResults" :id="listId" ref="body" :aria-hidden="!open || undefined" :inert="!open" role="listbox" class="max-h-[min(20rem,60vh)] overflow-y-auto border-t border-current/10 p-1.5">
        <div v-for="(row,i) in rows" :id="listId+'-'+i" :key="row.key" role="option" :aria-selected="i===active" :aria-disabled="row.item.disabled || undefined"
          :class="['flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm',i===active&&'bg-current/10',row.item.disabled&&'opacity-40']" @pointermove="active=i" @mousedown.prevent @click="choose(i)">
          <span>{{row.item.label}}</span><span class="text-xs opacity-60">{{row.layer.label}}</span>
        </div>
        <div v-if="!loading && !rows.length" role="status" class="px-4 py-5 text-center text-sm opacity-60">{{empty}}</div>
      </div>
    </div>
    <button v-for="(l,i) in layers" :key="l.value" type="button" data-glass-drop :aria-label="l.label" :title="l.label" :tabindex="apart?0:-1" :aria-hidden="!apart || undefined"
      :class="['absolute top-0 grid size-12 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-[#3291ff]',!apart&&'pointer-events-none opacity-0']"
      :style="{right:(layers.length-1-i)*56+'px',translate:'var(--glass-drop-x, 0px) 0',scale:'var(--glass-drop-size, 1)'}" @click="pick(l.value)">
      <span aria-hidden="true" data-glass-fallback class="absolute inset-0 -z-10 rounded-full border border-black/10 bg-white/70 backdrop-blur-md dark:bg-neutral-900/70" />
      <slot name="icon" :layer="l">{{l.label[0]}}</slot>
    </button>
  </div>
</template>
