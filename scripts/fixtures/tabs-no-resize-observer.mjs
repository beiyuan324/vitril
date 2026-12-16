import {createApp,h,reactive,nextTick} from 'vue'
import GlassTabs from '../../src/components/liquid-glass/GlassTabs.vue'
import '../../src/styles.css'

Object.defineProperty(window,'ResizeObserver',{value:undefined,configurable:true})
const state=reactive({labels:['Görünüm','Oturum bilgileri','Takım izinleri','Bildirim seçenekleri'],size:'sm',value:'0'})
const app=createApp({setup:()=>()=>h('main',{style:'padding:16px'},[
 h('button',{type:'button'},'Before'),
 h('div',{style:'width:162px;overflow:hidden'},[
  h(GlassTabs,{id:'fallback-tabs','aria-label':'Options',size:state.size,style:{width:'100%'},
   options:state.labels.map((label,id)=>({label,value:String(id)})),modelValue:state.value,
   'onUpdate:modelValue':v=>{state.value=v}}),
 ]),
 h(GlassTabs,{id:'inline-probe','aria-label':'Independent filters',options:[{label:'Day',value:'day'},{label:'Week',value:'week'}]}),
])})
const errors=[]
app.config.errorHandler=error=>errors.push(String(error))
app.mount('#fixture')
window.tabsMountErrors=errors
const reads={}
const scrollWidth=Object.getOwnPropertyDescriptor(Element.prototype,'scrollWidth').get
for(const id of ['fallback-tabs','inline-probe']){
 reads[id]=0
 Object.defineProperty(document.getElementById(id),'scrollWidth',{get(){
  reads[id]++
  return scrollWidth.call(this)
 }})
}
window.tabsWidthReads=()=>({...reads})
window.configureTabSizing=async patch=>{
 Object.assign(state,patch)
 await nextTick()
}
