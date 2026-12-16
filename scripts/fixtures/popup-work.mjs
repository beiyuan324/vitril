import {createApp, defineComponent, h, nextTick, shallowRef} from 'vue'
import {GlassPopupAnchor, GlassPopupSurface, useGlassPopup, usePopupPresence} from '../../src/components/liquid-glass/glass-popup'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

// Use the same popup factory as Select, Menu and Popover, without any
// third-party floating geometry or observers. Only the getter reads tempo.
const tempo=shallowRef('default'),open=shallowRef(false)
let app,reads=0
const Control=defineComponent({
 props:{index:Number},
 setup(props){
  const popup=useGlassPopup({opening:['stretch','morph','grow'][props.index%3],matchWidth:props.index%3===0,
   tempo:()=>{reads++;return tempo.value}})
  const {present,state}=usePopupPresence(open)
  return ()=>h('section',{style:'position:relative;height:125px'},[
   h('button',{'data-glass-host':'',style:'width:140px;height:40px;border-radius:20px'},[
    h(GlassPopupAnchor,{popup}),'Control '+props.index,
   ]),
   present.value?h('div',{'data-glass-popup':'',...state.value,style:'position:relative;width:155px;height:68px;border-radius:14px'},[
    h(GlassPopupSurface,{popup}),h('div',{'data-glass-list':''},'Example '+props.index),
   ]):null,
  ])
 },
})
window.surfaces={
 mount(profile='performance',count=30){
  open.value=false
  tempo.value='default'
  reads=0
  setGlassRendering(profile)
  app=createApp({render:()=>Array.from({length:count},(_,index)=>h(Control,{index,key:index}))})
  app.mount('#fixture')
 },
 unmount(){app.unmount();app=undefined},
 async setOpen(on){open.value=on;await nextTick()},
 async update(count){
  const start=reads
  for(let i=0;i<count;i++){
   tempo.value=tempo.value==='default'?'quick':'default'
   await nextTick()
  }
  return reads-start
 },
 initial:()=>reads,
}
