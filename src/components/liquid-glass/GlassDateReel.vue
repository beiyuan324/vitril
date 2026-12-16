<script setup lang="ts">
import { computed, onMounted, onScopeDispose, provide, shallowRef } from 'vue'
import DateReelWheel from './DateReelWheel.vue'
import {useFieldsetDisabled} from './controls/shared'
import { DATE_REEL, daysIn, makeReelClock, pad2, ReelClock } from './date-reel'
const clock=makeReelClock()
provide(ReelClock,clock)
onScopeDispose(()=>clock.stop())
type Mode='datetime'|'date'|'time'
type Parts={year:number;month:number;day:number;hour:number;minute:number}
const props=withDefaults(defineProps<{mode?:Mode;defaultValue?:string;min?:string;max?:string;hourCycle?:12|24;locale?:string;minuteStep?:1|5|10|15|30;intro?:boolean;disabled?:boolean;readOnly?:boolean;name?:string;form?:string;required?:boolean;label?:string;unavailable?:readonly string[]|((iso:string)=>boolean)}>(),
 {mode:'datetime',minuteStep:1,intro:true,label:'Date and time'})
const model=defineModel<string|null>()
const emit=defineEmits<{invalid:[value:string]}>()
const invalid=shallowRef(false)
const root=shallowRef<HTMLDivElement>()
const grouped=useFieldsetDisabled(root,true)
const blocked=computed(()=>props.disabled||grouped.value)
const seed=new Date()
seed.setMinutes(Math.round(seed.getMinutes()/props.minuteStep)*props.minuteStep,0,0)
const now={year:seed.getFullYear(),month:seed.getMonth()+1,day:seed.getDate(),hour:seed.getHours(),minute:seed.getMinutes()}
const docLang=shallowRef(typeof document==='undefined'?'en':document.documentElement.lang||'en')
let language:MutationObserver|undefined
onMounted(()=>{
 language=new MutationObserver(()=>docLang.value=document.documentElement.lang||'en')
 language.observe(document.documentElement,{attributes:true,attributeFilter:['lang']})
})
onScopeDispose(()=>language?.disconnect())
const locale=computed(()=>props.locale||docLang.value)
const twelve=computed(()=>props.hourCycle===12 || props.hourCycle!==24 && new Intl.DateTimeFormat(locale.value,{hour:'numeric'}).resolvedOptions().hour12===true)
function decode(value?:string|null):Parts{
 const m=value?.match(/^(?:(\d{4})-(\d{2})-(\d{2}))?(?:T)?(?:(\d{2}):(\d{2}))?$/)
 return {year:m?.[1]?+m[1]:now.year,month:m?.[2]?+m[2]:now.month,day:m?.[3]?+m[3]:now.day,hour:m?.[4]?+m[4]:now.hour,minute:m?.[5]?+m[5]:now.minute}
}
function encode(a:Parts){
 const date=`${String(a.year).padStart(4,'0')}-${pad2(a.month)}-${pad2(a.day)}`, time=pad2(a.hour)+':'+pad2(a.minute)
 return props.mode==='date'?date:props.mode==='time'?time:date+'T'+time
}
const state=computed(()=>decode(model.value??props.defaultValue))
const range=(n:number,from=0)=>Array.from({length:Math.max(0,n)},(_,i)=>i+from)
const lo=computed(()=>props.min&&props.mode!=='time'?decode(props.min).year:now.year-100)
const hi=computed(()=>props.max&&props.mode!=='time'?decode(props.max).year:now.year+20)
// Column labels change with their locale, range or step, not every time a
// different wheel moves. Keep these caches local to the mounted control.
const options=(values:number[],format:(value:number)=>string=String)=>({values,entries:values.map(format)})
const years=computed(()=>options(range(hi.value-lo.value+1,lo.value)))
const calendar=computed(()=>{
 const L=locale.value
 const dtf=new Intl.DateTimeFormat(L,{month:'short',timeZone:'UTC'})
 const months=options(range(12,1),m=>dtf.format(Date.UTC(2024,m-1,1)))
 const order=new Intl.DateTimeFormat(L,{year:'numeric',month:'short',day:'numeric'}).formatToParts(seed).map(p=>p.type)
 return {months,order}
})
const dayCount=computed(()=>daysIn(state.value.year,state.value.month))
const days=computed(()=>options(range(dayCount.value,1)))
const hours=computed(()=>twelve.value?options(range(12,1)):options(range(24),pad2))
const minutes=computed(()=>options(range(60/props.minuteStep).map(i=>i*props.minuteStep),pad2))
const periods=computed(()=>{
 const dtf=new Intl.DateTimeFormat(locale.value,{hour:'numeric',hour12:true,timeZone:'UTC'})
 return options([0,1],i=>dtf.formatToParts(Date.UTC(2024,0,1,i*12)).find(p=>p.type==='dayPeriod')?.value??(i?'PM':'AM'))
})
type Reel={id:keyof Parts|'ampm';label:string;entries:string[];values:number[];index:number;loop:boolean}
const reels=computed<Reel[]>(()=>{
 const a=state.value
 const items:Reel[]=[]
 if(props.mode!=='time'){
  const {months,order}=calendar.value
  items.push(
   {id:'month',label:'Month',...months,index:a.month-1,loop:true},
   {id:'day',label:'Day',...days.value,index:a.day-1,loop:true},
   {id:'year',label:'Year',...years.value,index:Math.min(a.year-lo.value,years.value.values.length-1),loop:false},
  )
  items.sort((a,b)=>order.indexOf(a.id as Intl.DateTimeFormatPartTypes)-order.indexOf(b.id as Intl.DateTimeFormatPartTypes))
 }
 if(props.mode!=='date'){
  items.push(
   {id:'hour',label:'Hour',...hours.value,index:twelve.value?(a.hour+11)%12:a.hour,loop:true},
   {id:'minute',label:'Minute',...minutes.value,index:Math.min(60/props.minuteStep-1,Math.round(a.minute/props.minuteStep)),loop:true},
  )
  if(twelve.value)items.push({id:'ampm',label:'AM or PM',...periods.value,index:a.hour>=12?1:0,loop:false})
 }
 return items
})
function change(id:Reel['id'],index:number){
 if(blocked.value||props.readOnly)return
 const a={...state.value}
 switch(id){
  case 'year':a.year=lo.value+index;break
  case 'month':a.month=index+1;break
  case 'day':a.day=index+1;break
  case 'hour':a.hour=twelve.value?(index+1)%12+(a.hour>=12?12:0):index;break
  case 'minute':a.minute=index*props.minuteStep;break
  case 'ampm':a.hour=a.hour%12+12*index;break
 }
 a.day=Math.min(a.day,daysIn(a.year,a.month))
 let value=encode(a)
 if(props.min && value<props.min)value=props.min
 if(props.max && value>props.max)value=props.max
 const day=value.split('T')[0]
 const barred=typeof props.unavailable==='function'?props.unavailable(value):props.unavailable?.some(candidate=>candidate===value||candidate===day)
 invalid.value=Boolean(barred)
 if(barred){emit('invalid',value);return}
 model.value=value
}
// Tab can leave a partially visible wheel where it is. After native focus
// scrolling, reveal just that column and its ring within the horizontal reel.
function revealColumn(event:FocusEvent){
 const group=event.currentTarget,column=event.target
 if(!(group instanceof HTMLElement&&column instanceof HTMLElement&&column.matches('[role=spinbutton]:focus-visible')))return
 requestAnimationFrame(()=>{
  if(document.activeElement!==column||column.hasAttribute('data-pressed')||group.scrollWidth<=group.clientWidth)return
  const view=group.getBoundingClientRect(),cell=column.getBoundingClientRect()
  const by=cell.width+8>view.width
   ? (cell.left+cell.right-view.left-view.right)/2
   : Math.min(0,cell.left-view.left-4)+Math.max(0,cell.right-view.right+4)
  if(Math.abs(by)>.5)group.scrollLeft+=by
 })
}
</script>
<template>
  <div ref="root" role="group" :aria-disabled="blocked||undefined" :tabindex="blocked?-1:undefined" class="relative isolate inline-flex max-w-full overflow-x-auto" :aria-label="label" @focusin="revealColumn">
    <!-- Anchor the selection band to every column, not the scrollport.
         Its height follows the wheel lens even at enlarged default font sizes. -->
    <div class="relative flex shrink-0 px-2">
      <div aria-hidden="true" class="pointer-events-none absolute inset-x-1 top-1/2 z-[1] -translate-y-1/2 rounded-xl bg-black/[0.05] dark:bg-white/[0.1] forced-colors:border-y"
        :style="{height:DATE_REEL.row+'px'}" />
      <DateReelWheel v-for="(r,i) in reels" :key="r.id" :label="r.label" :entries="r.entries" :values="r.values" :invalid="invalid" :value="Math.max(0,r.index)" :loop="r.loop"
        :order="i" :year="r.id==='year'" :minute-step="r.id==='minute'?minuteStep:1" :intro="intro" :disabled="blocked" :read-only="readOnly" @change="change(r.id,$event)" />
    </div>
    <input v-if="name" type="hidden" :form="form" :name="name" :disabled="disabled" :value="model ?? encode(state)" />
  </div>
</template>
