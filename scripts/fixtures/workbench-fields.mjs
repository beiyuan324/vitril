import {createApp,h,reactive,ref} from 'vue'
import GlassSearch from '../../src/components/liquid-glass/GlassSearch.vue'
import GlassInput from '../../src/components/liquid-glass/GlassInput.vue'
import '../../src/styles.css'

const form=reactive({keyword:'预置',notes:'',filterOnly:true,readonly:false,disabled:false})
const search=ref(),notes=ref()
const report={remote:[],aborted:[],changes:[],escapes:0}
const layers=[{value:'catalog',label:'Catalog',search(query,signal){
 report.remote.push(query)
 signal.addEventListener('abort',()=>report.aborted.push(query),{once:true})
 return new Promise(()=>{})
}}]
window.workbench={form,report,search,notes}
createApp({render:()=>h('main',{onKeydown:e=>{if(e.key==='Escape')report.escapes++}},[
 h(GlassSearch,{ref:search,label:'商品',filterOnly:form.filterOnly,layers,
   readonly:form.readonly,disabled:form.disabled,clearLabel:'清空筛选',
   modelValue:form.keyword,'onUpdate:modelValue':v=>form.keyword=v,
   onQueryChange:v=>report.changes.push(v)}),
 h(GlassInput,{ref:notes,multiline:true,rows:4,'aria-label':'提示词',disabled:form.disabled,
   clearLabel:'清空提示词',modelValue:form.notes,'onUpdate:modelValue':v=>form.notes=v}),
])}).mount('#fixture')
