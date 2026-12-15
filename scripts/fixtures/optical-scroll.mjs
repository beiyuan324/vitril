import { createApp, h } from 'vue'
import GlassCard from '../../src/components/liquid-glass/GlassCard.vue'
import { setGlassRendering } from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

setGlassRendering('optical')
createApp({
 render: () => h('main', { style: 'min-height:2500px;background:linear-gradient(30deg,#825,#368,#fc7)' }, [
  h('div', { id:'independent', style:'height:132px;width:220px;overflow:auto' }, [
   h('div', { style:'height:850px' }, 'Independent scroller'),
  ]),
  h('div', { style:'height:950px' }),
  h('div', { id:'deck', style:'height:156px;width:200px;overflow:auto;display:flex;flex-direction:column;gap:6px' },
   Array.from({length:30}, (_, i) => h(GlassCard, {
    key:i, shadow:false, 'data-probe':i, style:'position:relative;flex:none;width:100%;height:60px;isolation:isolate',
   }, () => ['Surface ' + i]))),
 ]),
}).mount('#fixture')
