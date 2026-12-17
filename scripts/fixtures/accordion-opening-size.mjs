import {createApp,h,onScopeDispose,ref} from 'vue'
import Accordion from '../../src/components/liquid-glass/GlassAccordion.vue'
import '../../src/styles.css'

const nativeFrame=window.requestAnimationFrame.bind(window)
const observers=new Map(), RO=window.ResizeObserver
const observe=RO.prototype.observe,unobserve=RO.prototype.unobserve,disconnect=RO.prototype.disconnect
RO.prototype.observe=function(el,...args){
 const root=el.closest('[data-glass-accordion-item]')
 if(root){
  if(!observers.has(this))observers.set(this,new Set())
  observers.get(this).add(el)
 }
 return observe.call(this,el,...args)
}
RO.prototype.unobserve=function(el,...args){
 const targets=observers.get(this)
 targets?.delete(el)
 if(targets&&!targets.size)observers.delete(this)
 return unobserve.call(this,el,...args)
}
RO.prototype.disconnect=function(...args){
 observers.delete(this)
 return disconnect.apply(this,args)
}
const watchSize=el=>el?.getBoundingClientRect().height??0
const variant=ref('tiles'),page=ref('main'),value=ref(''),lines=ref(1),arm=ref(false),collapsed=ref(1)
const names=Array.from({length:11},(_,i)=>({value:String(i),label:'Panel '+i}))
let timer, openingSamples
addEventListener('hashchange',()=>{page.value=location.hash==='#away'?'away':'main'})
function update(v){
 value.value=v;clearTimeout(timer)
 if(v!=='0'||!arm.value)return
 arm.value=false
 timer=setTimeout(()=>{
  lines.value=12
  timer=setTimeout(()=>{lines.value=6},105)
 },90)
 // Start in the same browser turn as the trusted opening, rather than
 // waiting for a round trip through the test runner after the key/click.
 openingSamples=window.openingSizeAudit.sample(1650)
}
const Panels={setup(){
 onScopeDispose(()=>{clearTimeout(timer);value.value='';lines.value=1})
 return ()=>h(Accordion,{items:names,variant:variant.value,modelValue:value.value,'onUpdate:modelValue':update},
  {default:({item})=>h('div',{'data-fixture-copy':item.value,style:'min-width:210px'},[
   ...Array.from({length:item.value==='0'?lines.value:collapsed.value},(_,i)=>h('p',{key:i,style:'margin:0;line-height:22px'},'Loaded content row '+(i+1))),
   h('button',{type:'button'},'End '+item.label)
  ])})
}}
createApp({setup:()=>()=>h('main',{style:'max-width:410px;margin:12px'},[
 h('nav',[h('a',{href:'#away'},'Leave'),h('a',{href:'#main',style:'margin-left:10px'},'Return')]),
 h('div',{style:'display:flex;gap:4px;flex-wrap:wrap'},[
  h('button',{type:'button',onClick:()=>{arm.value=false;variant.value=variant.value==='tiles'?'pills':'tiles'}},'Change variant'),
  h('button',{type:'button',onClick:()=>{openingSamples=undefined;arm.value=true}},'Load after opening'),
  h('button',{type:'button',onClick:()=>collapsed.value+=4},'Update collapsed rows'),
 ]),
 page.value==='main'?h(Panels,{key:variant.value}):h('h1','Other route'),
])}).mount('#fixture')
const targets=()=>[...observers.values()].flatMap(t=>[...t].map(el=>el.closest('[data-glass-accordion-item]')?.dataset.glassAccordionItem))
window.openingSizeAudit={
 targets,
 samples:()=>openingSamples??[],
 sample(duration){
  const samples=[]
  return new Promise(resolve=>{
   const start=performance.now()
   function frame(now) {
    const host=document.querySelector('[data-glass-accordion-item="0"]')
    const panel=host?.querySelector('[data-glass-accordion-panel]')
    const inner=panel?.querySelector('[data-fixture-copy]')
    if(host?.hasAttribute('data-open')){
     const el=variant.value==='tiles'?panel:host
     samples.push({height:watchSize(el),natural:watchSize(inner),fixed:!!el?.style.height,owners:targets(),lines:lines.value})
    }
    if(now-start<duration)nativeFrame(frame)
    else resolve(samples)
   }
   nativeFrame(frame)
  })
 },
}
