import {createApp,h,reactive,nextTick} from 'vue'
import GlassTabs from '../../src/components/liquid-glass/GlassTabs.vue'
import '../../src/styles.css'

Object.defineProperty(window,'ResizeObserver',{value:undefined,configurable:true})
const state=reactive({wideLabels:true,value:'0'})
const labels=()=>state.wideLabels?['Görünüm','Oturum bilgileri','Takım izinleri','Bildirim seçenekleri']:['A','B','C','D']
const app=createApp({setup:()=>()=>h('main',{style:'padding:16px'},[
 h('button',{type:'button'},'Before'),
 h('div',{style:'width:162px;overflow:hidden'},[
  h(GlassTabs,{id:'fallback-tabs','aria-label':'Options',size:'sm',style:{width:'100%'},
   options:labels().map((label,id)=>({label,value:String(id)})),modelValue:state.value,
   'onUpdate:modelValue':v=>{state.value=v}}),
 ]),
])})
const errors=[]
app.config.errorHandler=error=>errors.push(String(error))
app.mount('#fixture')
window.tabsMountErrors=errors
window.makeTabsFit=async()=>{
 state.wideLabels=false
 await nextTick()
}
