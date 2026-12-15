import {createApp,h,reactive,nextTick} from 'vue'
import Range from '../../src/components/liquid-glass/controls/GlassRangeSlider.vue'
import '../../src/styles.css'

const state=reactive({group:false,name:'Sales tax rate',description:'tax-help',labelledBy:undefined,visible:'',v:5,disabled:false,readOnly:false})
const changes=[]
const assign=async value=>{Object.assign(state,value);await nextTick()}
window.rangeAudit={assign,read:()=>({v:state.v,changes:changes.slice(),form:new FormData(document.querySelector('form')).get('tax')})}
createApp({render:()=>h('main',[
 h('button',{id:'before'},'Previous'),
 h('p',{id:'tax-title'},'Local rate'),
 h('p',{id:'tax-help'},'Whole percentage points'),
 h('p',{id:'tax-limits'},'Between 0 and 20 percent'),
 h('form',null,[h('fieldset',{disabled:state.group},[
 h(Range,{
  label:state.visible, id:'tax', name:'tax', 'aria-label':state.name,'aria-labelledby':state.labelledBy,
  'aria-describedby':state.description,'aria-valuetext':state.v+' percent',min:0,max:20,
  disabled:state.disabled,readOnly:state.readOnly,modelValue:state.v,
  'onUpdate:modelValue':v=>{state.v=v;changes.push(v)},
 }),
 ])]),
 h(Range,{label:'Volume',min:0,max:100,modelValue:50}),
 h('button',{id:'after'},'Next'),
])}).mount('#fixture')
