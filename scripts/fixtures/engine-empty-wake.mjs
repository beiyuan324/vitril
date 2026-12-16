import {createApp,h,shallowRef} from 'vue'
import {GlassButton,GlassCard,followGlass,setGlassRendering} from '../../src/components/liquid-glass'
import '../../src/styles.css'

const snapshot={frames:0,attempts:0,contexts:0,clicks:0,measures:0}
const raf=window.requestAnimationFrame,context=HTMLCanvasElement.prototype.getContext
let blockGL=false
window.requestAnimationFrame=fn=>raf.call(window,t=>{snapshot.frames++;fn(t)})
HTMLCanvasElement.prototype.getContext=function(type,...args){
 if(type==='webgl2'){
  snapshot.attempts++
  if(blockGL)return null
  const gl=context.call(this,type,...args)
  if(gl)snapshot.contexts++
  return gl
 }
 return context.call(this,type,...args)
}
window.engineWakeAudit={
 read:()=>({...snapshot}),
 mount(profile,blocked=false){
  blockGL=blocked
  if(profile==='optical')setGlassRendering(profile)
  const card=shallowRef(false),details=shallowRef(false)
  window.addEventListener('hashchange',()=>{details.value=location.hash==='#details'})
  createApp({render:()=>h('main',{style:'padding:20px'},[
   h('h1',details.value?'Details':'Dashboard'),
   h('button',{id:'island',type:'button',onClick:()=>{card.value=!card.value}},card.value?'Remove glass':'Mount glass'),
   h('a',{href:'#details',style:'margin-left:1em'},'Open details'),
   h('section',{id:'controls',style:'margin-block:1rem;display:flex;gap:1em'},[
    h(GlassButton,{renderGlass:profile==='optical'?false:undefined,action:()=>snapshot.clicks++},()=>'Update CSS control'),
    h('button',{type:'button',onClick:()=>followGlass(document.getElementById('controls'))},'Follow controls'),
   ]),
   !details.value&&card.value?h(GlassCard,{id:'island-card',style:'width:220px;height:90px;padding:15px'},()=>'Optional glass'):null,
  ])}).mount('#fixture')
  document.getElementById('controls').querySelector('[data-glass-host]').addEventListener('glass-measure',()=>snapshot.measures++)
 },
}
