import {createApp,h,nextTick,reactive} from 'vue'
import GlassInput from '../../src/components/liquid-glass/GlassInput.vue'
import Checkbox from '../../src/components/liquid-glass/controls/GlassCheckbox.vue'
import Switch from '../../src/components/liquid-glass/controls/GlassSwitch.vue'
import '../../src/styles.css'

window.forms={}
for(const key of ['a','b']){
 const root=document.createElement('section')
 root.id=key
 document.querySelector('#fixture').append(root)
 const state=reactive({first:'',second:'',linked:'',checked:false,notify:false,naming:{},owner:key,prevent:false,custom:'',reject:false,show:true,disabled:false})
 const events=[]
 const bind=name=>({modelValue:state[name],'onUpdate:modelValue':v=>{
  events.push([name,v])
  if(!state.reject||name!=='second')state[name]=v
 }})
 const text=name=>h(GlassInput,{name,'aria-label':key+' '+name,clearLabel:key+' clear '+name,...bind(name),
   ...(name==='linked'?{form:'form-'+state.owner}:{disabled:state.disabled})})
 const app=createApp({setup:()=>()=>h('div',[
  h('form',{id:'form-'+key,onReset:e=>{if(state.prevent)e.preventDefault();else if(state.custom)state.first=state.custom},
   onInput:e=>events.push(['input',e.target.name]),onChange:e=>events.push(['change',e.target.name])},[
   text('first'),text('second'),
   h(GlassInput,{name:'plain','aria-label':key+' plain',clearLabel:key+' clear plain',required:true,error:key+' missing',hideAfter:0,shake:false}),
   h('span',{id:key+'-title'},key+' title'),h('span',{id:key+'-hint'},key+' hint'),
   h(Checkbox,{label:key+' agree',description:key+' details',name:'agree',...bind('checked'),...state.naming}),
   h(Switch,{label:key==='a'?'':key+' notify',description:key+' notifications',...bind('notify'),...state.naming}),
   h('button',{type:'reset'},key+' reset'),
  ]),
  state.show&&text('linked'),
 ])})
 app.config.idPrefix='form-'+key
 app.mount(root)
 window.forms[key]={
  read:()=>({values:[state.first,state.second,state.linked],events,data:[...new FormData(root.querySelector('form'))]}),
  clear:()=>events.splice(0),
  set:async patch=>{Object.assign(state,patch);await nextTick()},
 }
}
