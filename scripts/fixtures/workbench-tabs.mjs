import {createApp,h,ref} from 'vue'
import GlassTabs from '../../src/components/liquid-glass/GlassTabs.vue'
import '../../src/styles.css'

const model=ref(0), count=ref(2), accepted=[]
const choices=()=>[
 {value:0,label:'Numeric',count:0},
 {value:'0',label:'String',count:count.value},
 {value:1,label:'Disabled',disabled:true,count:1},
 {value:'',label:'Empty',count:8,'aria-label':'Unassigned'},
]
window.tabs={
 setCount(value){count.value=value},
 read(){return {value:model.value, type:typeof model.value, accepted, form:[...new FormData(document.getElementById('data'))]}},
}
createApp({render:()=>h('main',{style:'padding:12px'},[
 h('form',{id:'data'},[h(GlassTabs,{
  id:'choices',name:'choice','aria-label':'Choices',style:{width:'fit-content'},density:'compact',
  options:choices(),modelValue:model.value,'onUpdate:modelValue':v=>{accepted.push(v);model.value=v},
 })]),
 h(GlassTabs,{'aria-label':'Normal density',options:[{value:0,label:'Default'}]}),
 h(GlassTabs,{'aria-label':'Explicit size',density:'compact',size:'lg',options:[{value:0,label:'Large'}]}),
])}).mount('#fixture')
