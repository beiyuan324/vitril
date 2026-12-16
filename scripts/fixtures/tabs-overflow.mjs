import {createApp,h,nextTick,reactive} from 'vue'
import GlassTabs from '../../src/components/liquid-glass/GlassTabs.vue'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

const sets={
 short:['Gün','Hafta','Ay','Yıl'],
 latin:['Görünüm','Etkinlik geçmişi','Oturum bilgileri','Birleşik istatistikler','Takım izinleri','Bağlantıları yönet','Bildirim seçenekleri'],
 rtl:['عرض','سجل النشاط','معلومات الجلسة','إحصاءات مفصلة','أذونات الفريق','إدارة الروابط','خيارات الإشعارات'],
}
const scene=reactive({mode:'short',value:'0',width:176,profile:'performance',axis:'horizontal',fixed:false,extra:false})
const events=[]
const tracked=new Map()
const NativeObserver=window.ResizeObserver
window.ResizeObserver=class extends NativeObserver {
 observe(el,options){
  if(el.id==='tabs'||el.id==='probe-tabs')tracked.set(el,this)
  super.observe(el,options)
 }
 unobserve(el){tracked.delete(el);super.unobserve(el)}
 disconnect(){
  for(const [el,observer] of tracked)if(observer===this)tracked.delete(el)
  super.disconnect()
 }
}
const list=()=>sets[scene.mode].map((label,i)=>({value:String(i),label,disabled:i===1}))
const pageScroll={width:'min(282px, 100%)',height:'270px',overflowY:'auto',border:'1px solid'}
const outerSpace=height=>h('div',{style:{height:height+'px'}})
createApp({setup:()=>()=>h('main',{style:'padding-inline:16px'},[
 outerSpace(50),
 h('section',{id:'scroller',style:pageScroll},[
  outerSpace(116),
  h('form',{id:'tab-form'},[
   h('button',{id:'before',type:'button'},'Before'),
   h('div',{id:'column',style:{width:scene.width+'px',overflow:'hidden',outline:'1px dashed'},dir:scene.mode==='rtl'?'rtl':'ltr'},[
    h(GlassTabs,{key:scene.profile,id:'tabs','aria-label':'Options',style:scene.fixed?{width:'100%'}:undefined,name:'view',size:'lg',orientation:scene.axis,options:list(),modelValue:scene.value,
     'onUpdate:modelValue':v=>{events.push(v);scene.value=v}}),
   ]),
   h('button',{id:'after',type:'button'},'After'),
   scene.extra&&h('div',{hidden:true},[h(GlassTabs,{id:'probe-tabs','aria-label':'Probe options',options:list()})]),
  ]),
  outerSpace(520),
 ]),
 outerSpace(520),
])}).mount('#fixture')
window.fixture={
 async set(patch){
  if(patch.profile)setGlassRendering(patch.profile)
  Object.assign(scene,patch)
  await nextTick()
  const group=document.getElementById('tabs')
  if(group)group.scrollLeft=0
  document.getElementById('scroller').scrollTop=79
  events.length=0
 },
 resources:()=>({targets:tracked.size,observers:new Set(tracked.values()).size}),
 read:()=>({value:scene.value,events:events.slice(),form:[...new FormData(document.getElementById('tab-form'))]}),
}
