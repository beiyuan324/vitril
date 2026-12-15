import {createApp,h,nextTick,reactive} from 'vue'
import Button from '../../src/components/liquid-glass/GlassButton.vue'
import Checkbox from '../../src/components/liquid-glass/controls/GlassCheckbox.vue'
import Switch from '../../src/components/liquid-glass/controls/GlassSwitch.vue'
import Slider from '../../src/components/liquid-glass/controls/GlassRangeSlider.vue'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

// Six isolated groups: expose one quartet, or scroll every control away.
let app,rows,peer
window.quartets={
 async mount(profile,initial){
  setGlassRendering(profile)
  rows=reactive(Array.from({length:6},()=>({...initial})))
  app=createApp({render:()=>h('form',{style:'width:310px;margin:0 auto'},[
   ...rows.map((row,i)=>{
    const field=(component,key)=>h(component,{
     name:key+i,label:key+i,modelValue:row[key],'onUpdate:modelValue':v=>row[key]=v,
     ...(component===Slider?{showValue:key==='level'}:{}),
    })
    return h('section',{id:'group'+i,key:i,style:'height:155vh;padding-top:48px;display:grid;align-content:start;gap:28px'},[
     field(Switch,'sw'),field(Checkbox,'check'),field(Slider,'level'),field(Slider,'bare'),
    ])
   }),
   h('div',{style:'height:150vh'}),
  ])})
  app.mount('#fixture')
  await nextTick()
 },
 async set(patch,from=0,to=rows.length){
  for(let i=from;i<to;i++)Object.assign(rows[i],patch)
  await nextTick();await nextTick()
 },
 unmount:()=>app.unmount(),
 // A separately mounted slider (same shared renderer) and a GlassLayer
 // button (a different renderer) must both outlive the original app.
 mountPeer(){
  const host=document.createElement('aside')
  host.id='peer'
  host.style='position:fixed;bottom:8px;left:46px;width:328px;display:flex;align-items:center;gap:26px'
  document.body.appendChild(host)
  const live=reactive({value:40,clicks:0})
  peer=createApp({render:()=>[
   h(Slider,{label:'Live',showValue:false,modelValue:live.value,'onUpdate:modelValue':v=>live.value=v}),
   h(Button,{onClick:()=>live.clicks++},()=>['Test '+live.clicks]),
  ]})
  peer.mount(host)
 },
 removePeer(){
  peer.unmount()
  document.getElementById('peer').remove()
 },
}
