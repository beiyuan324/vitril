import {createApp,h,nextTick,reactive} from 'vue'
import Slider from '../../src/components/liquid-glass/controls/GlassRangeSlider.vue'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

const s=reactive({count:24,values:Array(24).fill(50),min:0,max:100,step:1,disabled:false,group:false,readOnly:false,showValue:true})
let app
window.ranges={
 async mount(profile){
  setGlassRendering(profile)
  s.values.fill(50)
  s.min=0;s.max=100;s.step=1;s.disabled=false;s.readOnly=false
  app=createApp({render:()=>h('main',[
   h('form',{style:'width:300px;max-width:calc(100vw - 32px);margin:16px'},[
    h('fieldset',{disabled:s.group,style:'display:grid;gap:20px;min-width:0;padding:0;border:0'},
    Array.from({length:s.count},(_,i)=>h(Slider,{
     key:i,label:'Level '+i,name:'level'+i,showValue:s.showValue,
     modelValue:s.values[i],'onUpdate:modelValue':v=>s.values[i]=v,
     min:s.min,max:s.max,step:s.step,disabled:s.disabled,readOnly:s.readOnly,
    }))),
   ]),
   h('div',{style:'height:160vh'}),
  ])})
  app.mount('#fixture')
  await nextTick()
 },
 async set({all,...patch}){
  Object.assign(s,patch)
  if(all!==undefined)s.values.fill(all)
  await nextTick();await nextTick()
 },
 unmount:()=>app.unmount(),
}
