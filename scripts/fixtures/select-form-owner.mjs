import {createApp,h,reactive,nextTick} from 'vue'
import GlassSelect from '../../src/components/liquid-glass/GlassSelect.vue'
import '../../src/styles.css'
const state=reactive({cancel:false,disabled:false,lead:false,controlled:'b',veto:false,replace:false,shown:true})
const options=[{value:'a',label:'Alpha'},{value:'b',label:'Bravo'},{value:'c',label:'Charlie'},{value:'x',label:'Excluded',disabled:true}]
const field=(label,name,def,attrs={})=>h(GlassSelect,{label,name,defaultValue:def,placeholder:'Pick one',options,...attrs})
const native=(label,name,def,attrs={})=>h('select',{'aria-label':label,name,...attrs},options.map(o=>h('option',{value:o.value,selected:o.value===def,disabled:o.disabled},o.label)))
const logs=[],changes=[]
const labelOf=value=>options.find(o=>o.value===value)?.label??'Pick one'
const addr=id=>Object.fromEntries(new FormData(document.getElementById(id)))
window.selectForms={
 set:async patch=>{Object.assign(state,patch);await nextTick()},
 data:()=>({first:addr('first'),second:addr('second'),logs:logs.slice(),controlled:state.controlled,changes:changes.slice(),name:labelOf(state.controlled)}),
}
createApp({render:()=>h('main',{style:'max-width:800px;display:grid;grid-template-columns:1fr 1fr;padding:12px;gap:12px'},[
 h('form',{id:'first',onReset:e=>{if(state.cancel)e.preventDefault()},onChange:e=>logs.push([e.target.form?.id,e.target.name,e.target.value])},[
  h('fieldset',{id:'group',disabled:state.disabled},[
   state.lead?h('legend',{key:'first'},'Other first legend'):null,
   h('legend',{key:'legend'},[field('Legend glass','legend','a'),native('Legend native','legendReference','a')]),
   state.shown?field('First glass','choice','a'):null,
   native('First native','reference','a'),
  ]),
  h('button',{type:'reset'},'Reset first'),
 ]),
 h('form',{id:'second',onReset:()=>{if(state.replace)state.controlled='a'},onChange:e=>logs.push([e.target.form?.id,e.target.name,e.target.value])},[
  field('Second glass','fourth','c'),
  native('Second native','fourthReference','c'),
  field('Initially empty','empty',undefined),
  field('Controlled glass','owned',undefined,{modelValue:state.controlled,'onUpdate:modelValue':value=>{changes.push(value);if(!state.veto)state.controlled=value}}),
  h('button',{type:'reset'},'Reset second'),
 ])
])}).mount('#fixture')
