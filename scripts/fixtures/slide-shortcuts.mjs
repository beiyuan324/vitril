import {createApp,h,nextTick,reactive} from 'vue'
import Slide from '../../src/components/liquid-glass/GlassSlideToConfirm.tsx'
import '../../src/styles.css'

const state=reactive({serial:0,capture:false,disabled:false,reset:140})
const requests=[],keys=[],jobs=[]
function submit(){
 document.querySelector('form').requestSubmit()
 return new Promise((resolve,reject)=>jobs.push({resolve,reject}))
}
window.confirmAudit={
 set:async patch=>{Object.assign(state,patch);await nextTick()},
 settle:async (failure=false)=>{
  jobs.shift()?.[failure?'reject':'resolve'](new Error('Manual retry'))
  await nextTick();await nextTick()
 },
 read:()=>({requests:requests.slice(),keys:keys.slice(),pending:jobs.length}),
 clear:()=>{requests.splice(0);keys.splice(0)},
}
createApp({render:()=>h('main',{style:'min-height:2000px;padding:8px'},[
 h('button',{id:'before',type:'button'},'Before'),
 h('form',{
  style:'width:385px;max-width:100%',
  onKeydownCapture:event=>{if(state.capture&&event.key==='End')event.preventDefault()},
  onKeydown:event=>{if(event.key==='End')keys.push([event.isTrusted,event.ctrlKey,event.metaKey,event.altKey,event.defaultPrevented])},
  onSubmit:event=>{event.preventDefault();requests.push(Object.fromEntries(new FormData(event.target)))},
 },[
  h('input',{type:'hidden',name:'record',value:'local fixture'}),
  h(Slide,{key:state.serial,hint:false,shimmer:false,disabled:state.disabled,resetAfter:state.reset,
   label:'Confirm request',pendingLabel:'Sending',successLabel:'Sent',errorLabel:'Retry manually',onConfirm:submit}),
 ]),
 h('button',{type:'button',id:'after'},'After'),
])}).mount('#fixture')
