import {createApp,h} from 'vue'
import GlassRangeSlider from '../../src/components/liquid-glass/controls/GlassRangeSlider.vue'
import '../../src/styles.css'

const front=(label,props={})=>h('section',{style:'min-width:0'},[h(GlassRangeSlider,{label,...props})])
createApp({render:()=>h('main',{class:'bg-background text-foreground',style:'padding:12px;max-width:760px'},[
 h('button',{type:'button',id:'aim'},'Before'),
 h('div',{style:'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px'},[
  front('Mikrofonverstärkungseinstellung',{size:'md',startIcon:'sun',endIcon:'sun'}),
  front('Helligkeit',{size:'xl',startIcon:'sun',endIcon:'sun'}),
 ]),
 h('button',{type:'button'},'After')
])}).mount('#fixture')
