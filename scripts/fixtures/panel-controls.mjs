import {createApp,h,reactive,nextTick} from 'vue'
import Accordion from '../../src/components/liquid-glass/GlassAccordion.vue'
import Tabs from '../../src/components/liquid-glass/GlassTabs.vue'
import '../../src/styles.css'

const s=reactive({
 order:'axbc',disabled:'x',tab:'b',axis:'horizontal',rtl:false,redirect:false,
 mode:'tiles',multiple:false,outer:'a',inner:'',ids:'xabcy',blocked:'xy',defer:false,
})
const changes=[]
let pending
const entries=(ids,disabled,prefix)=>ids.split('').map(value=>({
 value,label:prefix+value.toUpperCase(),disabled:disabled.includes(value),
}))
window.panels={
 read:()=>({...s,changes,pending,form:[...new FormData(document.querySelector('form'))]}),
 set:async change=>{Object.assign(s,change);await nextTick()},
 commit:async()=>{s.outer=pending;pending=undefined;await nextTick()},
}
const app=createApp({setup:()=>()=>h('form',[
 h('button',{type:'button'},'Before'),
 h('div',[h(Tabs,{
  'aria-label':'Period',options:entries(s.order,s.disabled,''),name:'period',orientation:s.axis,dir:s.rtl?'rtl':'ltr',
  modelValue:s.tab,'onUpdate:modelValue':v=>{
   changes.push(['tab',v]);s.tab=v
   if(s.redirect)document.querySelector('form>button').focus()
  },
 })]),
 h('button',{type:'button'},'After'),
 h(Accordion,{
  items:entries(s.ids,s.blocked,'Outer '),variant:s.mode,multiple:s.multiple,modelValue:s.outer,
  'onUpdate:modelValue':v=>{changes.push(['outer',v]);if(s.defer)pending=v;else s.outer=v},
 },{default:({item})=>[
  h('input',{'aria-label':'Note '+item.value,value:'Example',style:'width:100px'}),
  item.value==='a'?h(Accordion,{
   variant:'tiles',items:entries('pq','','Inner '),modelValue:s.inner,'onUpdate:modelValue':v=>s.inner=v,
  }):null,
 ]}),
])})
app.mount('#fixture')
window.panels.unmount=()=>app.unmount()
