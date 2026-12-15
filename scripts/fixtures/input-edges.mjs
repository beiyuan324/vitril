import {createApp,h,ref,nextTick} from 'vue'
import Reel from '../../src/components/liquid-glass/GlassDateReel.vue'
import Check from '../../src/components/liquid-glass/controls/GlassCheckbox.vue'
import '../../src/styles.css'

const date=ref('2024-02-29'),disabled=ref(false),readOnly=ref(false),wide=ref(false),checked=ref(true)
const rejected=[]
window.edges={
 snapshot:()=>({date:date.value,rejected,form:Object.fromEntries(new FormData(document.querySelector('form')))}),
 change:async data=>{
  if('date' in data)date.value=data.date
  if('wide' in data)wide.value=data.wide
  if('disabled' in data)disabled.value=data.disabled
  if('readOnly' in data)readOnly.value=data.readOnly
  await nextTick()
 },
}
createApp({
 setup:()=>()=>h('form',{style:'width:380px;padding:10px'},[
  h(Reel,{mode:'date',label:'Calendar',name:'when',modelValue:date.value,locale:'en-US',intro:false,
   min:wide.value?'0001-01-01':'2024-01-20',max:wide.value?'9999-12-31':'2025-03-05',
   disabled:disabled.value,readOnly:readOnly.value,unavailable:['2024-03-04'],
   'onUpdate:modelValue':d=>date.value=d,onInvalid:d=>rejected.push(d)}),
  h('div',[
   h(Check,{label:'Accept',name:'accept',modelValue:checked.value,'onUpdate:modelValue':v=>checked.value=v}),
   h(Check,{label:'Locked',name:'locked',disabled:true,modelValue:true}),
  ]),
  h('button',{type:'button'},'After'),
 ]),
}).mount('#fixture')
