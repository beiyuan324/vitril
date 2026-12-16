import {createApp,h,nextTick,reactive} from 'vue'
import GlassInput from '../../src/components/liquid-glass/GlassInput.vue'
import GlassRangeSlider from '../../src/components/liquid-glass/controls/GlassRangeSlider.vue'
import GlassDateReel from '../../src/components/liquid-glass/GlassDateReel.vue'
import '../../src/styles.css'

const state=reactive({disabled:false,lead:false,partDisabled:false,deadline:'09:30',other:'14:00',exempt:'11:15',owner:'external',shown:true,legacy:false})
const events=[]
const values=(id)=>Object.fromEntries(new FormData(document.getElementById(id)))
const reel=(key,props={})=>h(GlassDateReel,{
 mode:'time',modelValue:state[key],minuteStep:5,hourCycle:24,locale:'en-US',intro:false,...props,
 'onUpdate:modelValue':value=>{state[key]=value;events.push([key,value])},
})
window.fieldsetReels={
 set:async patch=>{Object.assign(state,patch);await nextTick()},
 read:()=>({source:values('source'),external:values('external'),intervals:[state.deadline,state.other,state.exempt],events:events.slice()}),
 clear:()=>events.splice(0),
}
createApp({render:()=>h('main',{style:'padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:680px'},[
 h('form',{id:'source'},[
  h('button',{type:'button',id:'before'},'Before'),
  h('fieldset',{id:'grouped',disabled:state.disabled},[
   state.lead?h('legend',{key:'lead'},'Replacement first legend'):null,
   h('legend',{key:'legend'},[state.shown?reel('exempt',{name:'exempt',label:'Exempt label'}):null]),
   state.shown?reel('deadline',{name:'deadline',form:state.owner,label:'Deadline label',disabled:state.partDisabled}):null,
  ]),
  h('button',{type:'button',id:'after'},'After'),
 ]),
 h('form',{id:'external'},[state.shown?reel('other',{name:'other',label:'External label'}):null]),
 state.legacy?h('fieldset',{id:'legacy'},[
  h(GlassRangeSlider,{label:'Original range'}),
  h(GlassInput,{'aria-label':'Original text'}),
 ]):null,
])}).mount('#fixture')
