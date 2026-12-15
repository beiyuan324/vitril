import {createApp,h,reactive,nextTick} from 'vue'
import Range from '../../src/components/liquid-glass/controls/GlassRangeSlider.vue'
import Switch from '../../src/components/liquid-glass/controls/GlassSwitch.vue'
import Input from '../../src/components/liquid-glass/GlassInput.vue'
import '../../src/styles.css'

const state=reactive({disabled:false,readOnly:false,group:false,volume:50,min:0,max:100,step:1,sound:false,note:'First',other:'Second'})
const bind=key=>({modelValue:state[key],'onUpdate:modelValue':v=>state[key]=v})
window.controls={
 set:async values=>{Object.assign(state,values);await nextTick();await nextTick()},
 read:()=>({...state,form:Object.fromEntries(new FormData(document.querySelector('form')))}),
}
createApp({setup:()=>()=>{
 const flags={disabled:state.disabled,readOnly:state.readOnly}
 return h('form',{style:'width:360px;margin:8px'},[
  h('button',{type:'button'},'Before'),
  h('fieldset',{disabled:state.group},[
   h('legend','Audio'),
   h(Range,{label:'Volume',name:'volume',...bind('volume'),...flags,min:state.min,max:state.max,step:state.step}),
   h(Switch,{label:'Sound',name:'sound',description:'Device sound',...bind('sound'),...flags}),
   h(Input,{'aria-label':'Note',name:'note',clearLabel:'Clear note',...bind('note'),...flags}),
   h(Input,{'aria-label':'Other',name:'other',clearLabel:'Clear other',...bind('other'),readonly:state.readOnly}),
  ]),
  h('button',{type:'button'},'After'),
 ])
}}).mount('#fixture')
