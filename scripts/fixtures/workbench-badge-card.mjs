import {createApp,h,ref} from 'vue'
import {createMemoryHistory,createRouter,RouterLink} from 'vue-router'
import GlassBadge from '../../src/components/liquid-glass/GlassBadge.tsx'
import GlassCard from '../../src/components/liquid-glass/GlassCard.vue'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

setGlassRendering('optical')
const routeComponent={render:()=>null}
const router=createRouter({history:createMemoryHistory(),routes:['/','/products'].map(path=>({path,component:routeComponent}))})
const variant=ref('success')
window.display={path:()=>router.currentRoute.value.path,switchBadge:v=>{variant.value=v}}
createApp({render:()=>h('main',{style:'padding:16px'},[
 h('section',{id:'status'},[
  h(GlassBadge,{text:'Available',variant:variant.value,dotColor:'#123456'}),
  h(GlassBadge,{text:'Waiting',variant:'warning'}),
  h(GlassBadge,{text:'Removed',variant:'danger'}),
  h(GlassBadge,{text:'No alerts',variant:'neutral'}),
  h(GlassBadge,{text:'Plain static',static:true}),
 ]),
 h(GlassCard,{as:RouterLink,to:'/products',interactive:true,renderGlass:false},()=> 'Browse products'),
 h(GlassCard,{as:'button',type:'button',renderGlass:false},()=> 'Card button'),
])}).use(router).mount('#fixture')
