import {createApp,h,nextTick,reactive} from 'vue'
import GlassInput from '../../src/components/liquid-glass/GlassInput.vue'
import '../../src/styles.css'
for(const key of ['glass','native']){
 const node=document.createElement('section')
 node.id=key
 document.querySelector('#fixture').append(node)
 const state=reactive({value:'',disable:false,fieldset:false,controlled:false,hideAfter:0})
 const events=[]
 function record(e){const el=node.querySelector('input')
  events.push({type:e.type,v:el.value,m:state.value,c:!!e.isComposing,trust:e.isTrusted,valid:el.validity.valid,will:el.willValidate,
   data:e.type==='submit'?[...new FormData(el.form)]:null})
 }
 const attributes={name:'title',required:true,pattern:'.*\\S.*','aria-describedby':key+'-hint',
   onInput:record,onChange:record,onCompositionstart:record,onCompositionupdate:record,onCompositionend:record,onBlur:record,
   onInvalid:e=>{record(e);e.preventDefault()}}
 createApp({setup:()=>()=>h('form',{id:key+'-form',onSubmit:e=>{record(e);e.preventDefault()}},[
  h('label',{for:key+'-input'},key+' project title'),h('p',{id:key+'-hint'},'Public project title'),
  h('fieldset',{disabled:state.fieldset,style:'padding-block-end:44px'},[
   h('legend',{},'Project'),
   key==='glass'?h(GlassInput,{...attributes,id:key+'-input',disabled:state.disable,modelValue:state.value,
    'onUpdate:modelValue':v=>{events.push({type:'model',m:v});state.value=v},clearLabel:'Clear title',
    shake:false,invalid:state.controlled,error:'A title is required',hideAfter:state.hideAfter}):
    h('input',{...attributes,id:key+'-input',disabled:state.disable}),
  ]),
  h('button',{type:'submit'},'Submit '+key),h('button',{type:'reset'},'Reset '+key)
 ])}).mount(node)
 window[key]={
  async set(patch){Object.assign(state,patch);await nextTick()},
  clear(){events.length=0},
  read(){const el=node.querySelector('input')
   const d=el.getAttribute('aria-describedby')?.split(' ')??[]
   return {value:el.value,model:state.value,desc:d.map(id=>document.getElementById(id)?.textContent),
    error:el.parentElement.querySelector(':scope > span[aria-hidden="true"].absolute')?.textContent.trim()||null,aria:el.getAttribute('aria-invalid'),
    valid:el.validity.valid,will:el.willValidate,disabled:el.matches(':disabled'),focus:el===document.activeElement,
    data:[...new FormData(el.form)],events:events.slice()}
  }
 }
}
