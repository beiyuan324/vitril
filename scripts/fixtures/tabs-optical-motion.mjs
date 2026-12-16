import {createApp,h,nextTick,reactive} from 'vue'
import GlassTabs from '../../src/components/liquid-glass/GlassTabs.vue'
import GlassLens from '../../src/components/liquid-glass/GlassLens'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

const options=[{value:'week',label:'Week'},{value:'month',label:'Month'}]
const state=reactive({profile:'optical',tabs:'week',raw:'week',disabled:false})
const events=[]
setGlassRendering(state.profile)

// Count actual engine draws, not merely a successful WebGL feature probe.
let draws=0
const drawArrays=WebGL2RenderingContext.prototype.drawArrays
WebGL2RenderingContext.prototype.drawArrays=function(...args){
 draws++
 return drawArrays.apply(this,args)
}

createApp({setup:()=>()=>h('main',{class:'p-8'},[
 h(GlassTabs,{id:'tabs',key:state.profile,name:'period',options,modelValue:state.tabs,
  'onUpdate:modelValue':value=>{events.push(value);state.tabs=value}}),
 // GlassLens is also public and works with a standard tablist.
 h('div',{id:'direct-lens',role:'tablist','data-glass-host':'','aria-orientation':'horizontal',
  class:'relative isolate mt-16 inline-flex rounded-full bg-neutral-200 p-1'},[
  h(GlassLens,{value:state.raw,disabled:state.disabled}),
  ...options.map(({value,label})=>h('button',{role:'tab','data-value':value,
   'aria-selected':value===state.raw,class:'relative rounded-full px-4 py-2',onClick:()=>{state.raw=value}},[
    value===state.raw&&h('span',{'data-glass-highlight':'',class:'absolute inset-0 rounded-full bg-white [[data-glass-moving]_&]:opacity-0'}),
    h('span',{class:'relative z-20'},label),
   ])),
 ]),
])}).mount('#fixture')

window.fixture={
 get draws(){return draws},
 read:()=>({value:state.tabs,events:events.slice()}),
 async set(patch){
  if(patch.profile)setGlassRendering(patch.profile)
  Object.assign(state,patch)
  await nextTick()
 },
}
