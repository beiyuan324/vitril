import {createApp, h, nextTick, reactive} from 'vue'
import GlassNumberInput from '../../src/components/liquid-glass/GlassNumberInput.vue'
import '../../src/styles.css'

const state = reactive({price:0,clamp:false,disabled:false,cancel:false,veto:false,replace:false})
const updates=[], native=[]
window.numberTest = {
  set:async patch => { Object.assign(state,patch); await nextTick() },
  read:() => {
    const form = document.getElementById('numeric')
    const input = form.elements.price
    const {badInput,valueMissing,stepMismatch,rangeOverflow} = input.validity
    return {price:state.price,serialized:new FormData(form).get('price'),badInput,valueMissing,stepMismatch,rangeOverflow,
      updates:[...updates],native:[...native]}
  },
}
createApp({render:() => h('form',{
 id:'numeric', style:'display:grid;gap:8px;padding:12px',
 onReset:event => {
  if (state.cancel) event.preventDefault()
  if (state.replace) state.price=5
 },
 onInput:event => { if (event.target.name==='price') native.push(event.target.value) },
},[
 h('label',{for:'price'},'Price'),
 h('fieldset',{disabled:state.disabled},[
   h(GlassNumberInput,{id:'price',name:'price',modelValue:state.price,required:true,min:0,max:10,step:.25,clampOnBlur:state.clamp,
     'onUpdate:modelValue':value => { updates.push(value); if (!state.veto) state.price=value }},
   ),
 ]),
 h('input',{type:'number','aria-label':'Native reference',lang:'de-DE',step:.25}),
 h('button',{type:'reset'},'Reset'),
])}).mount('#fixture')
