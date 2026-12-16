import {createApp,h,nextTick,reactive} from 'vue'
import Slide from '../../src/components/liquid-glass/GlassSlideToConfirm.tsx'
import '../../src/styles.css'

const state=reactive({width:282,serial:0,size:'sm',disabled:false})
const requests=[],pointers=[],jobs=[]
const register=event=>pointers.push([event.type,event.isTrusted,event.pointerType,event.clientX,event.clientY,event.pointerId])
function request(){
 document.getElementById('case-form').requestSubmit()
 return new Promise(resolve=>jobs.push(resolve))
}
createApp({render:()=>h('main',{style:'min-height:580px;padding:8px'},[
 h('div',{id:'scroll-pane',role:'region','aria-label':'Nested visible scroll',style:'width:100%;height:220px;overflow:auto;overscroll-behavior:contain'},
  [h('div',{style:'height:70px'}),
   h('form',{id:'case-form',onSubmit:e=>{e.preventDefault();requests.push([e.isTrusted,[...new FormData(e.currentTarget)]])}},[
    h('input',{type:'hidden',name:'fixture',value:'local confirmation'}),
    h('div',{id:'row',style:{width:state.width+'px',maxWidth:'100%'},
     onPointerdownCapture:register,onPointermoveCapture:register,onPointerupCapture:register,onPointercancelCapture:register,
     onLostpointercaptureCapture:register,onClickCapture:register},[
     h(Slide,{key:state.serial,label:'Confirm',size:state.size,disabled:state.disabled,hint:false,shimmer:false,pendingLabel:'Sending',successLabel:'Sent',onConfirm:request})
    ])
   ]),
   h('div',{style:'height:430px'})]),
])}).mount('#fixture')
window.confirmGeometry={
 async fresh(){
  jobs.splice(0).forEach(resolve=>resolve())
  state.width=282
  state.size='sm'
  state.disabled=false
  state.serial++
  await nextTick()
  document.getElementById('scroll-pane').scrollTop=18
  requests.length=pointers.length=0
 },
 async size(width,size=state.size){state.width=width;state.size=size;await nextTick()},
 async disable(disabled){state.disabled=disabled;await nextTick()},
 async finish(){jobs.shift()?.();await nextTick();await nextTick()},
 read:()=>({requests:requests.slice(),pointers:pointers.slice(),jobs:jobs.length,scroll:document.getElementById('scroll-pane').scrollTop})
}
