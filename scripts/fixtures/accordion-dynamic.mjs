import {createApp,h,nextTick,reactive} from 'vue'
import Accordion from '../../src/components/liquid-glass/GlassAccordion.vue'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

// A preselected row may arrive later. Slot replacements must size themselves
// immediately even if no key has been pressed since insertion.
const s=reactive({order:'amz',open:['d'],size:56,profile:'performance'})
window.tileCase=async change=>{
 if(change.profile)setGlassRendering(change.profile)
 Object.assign(s,change)
 await nextTick()
}
createApp({render:()=>h('main',{style:'padding:16px;min-height:95vh;background:linear-gradient(20deg,#8151b2,#98eee7)'},[
 h(Accordion,{
  key:s.profile,variant:'tiles',multiple:true,modelValue:s.open,
  items:[...s.order].map(value=>({value,label:'Tile '+value})),
  'onUpdate:modelValue':value=>s.open=value,
 },{default:({item})=>h('div',{key:s.size,style:'height:'+s.size+'px'},item.value+' '+s.size)}),
])}).mount('#fixture')
