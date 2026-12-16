import {createApp,h,ref} from 'vue'
import GlassDateReel from '../../src/components/liquid-glass/GlassDateReel.vue'
import '../../src/styles.css'

const value=ref('2026-12-14T09:30')
window.dateUpdates=[]
const app=createApp({
 render:()=>h('main',{style:'padding:110vh 0'},[
  h(GlassDateReel,{modelValue:value.value,mode:'datetime',name:'date',hourCycle:24,minuteStep:5,locale:'zh-Hans',
   'onUpdate:modelValue':next=>{value.value=next;window.dateUpdates.push(next)}}),
 ]),
})
app.mount('#fixture')
window.unmountDate=()=>app.unmount()
