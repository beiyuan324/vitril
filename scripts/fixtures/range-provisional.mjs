import {createApp,h,nextTick,reactive} from 'vue'
import Range from '../../src/components/liquid-glass/controls/GlassRangeSlider.vue'
import '../../src/styles.css'

const state=reactive({v:50,min:0,max:100,step:1,mode:'accept'})
const changes=[],waiting=[]
const resolve=async index=>{
 const [value]=waiting.splice(index,1)
 if(value!==undefined)state.v=value
 await nextTick();await nextTick()
}
window.provisional={
 set:async patch=>{Object.assign(state,patch);await nextTick();await nextTick()},
 read:()=>({value:state.v,changes:changes.slice(),form:Object.fromEntries(new FormData(document.querySelector('form')))}),
 clear:()=>{changes.splice(0);waiting.splice(0)},
 resolve,
}
createApp({render:()=>h('form',{style:'width:385px;max-width:100%;margin:8px'},[
 h(Range,{name:'brightness',label:'Controlled brightness',modelValue:state.v,min:state.min,max:state.max,step:state.step,
  'onUpdate:modelValue':value=>{changes.push(value);if(state.mode==='accept')state.v=value;else if(state.mode==='defer')waiting.push(value)}}),
 h(Range,{name:'plain',label:'Internal brightness'}),
])}).mount('#fixture')
