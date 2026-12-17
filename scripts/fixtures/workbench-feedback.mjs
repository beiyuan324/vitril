import {createApp, h, nextTick, reactive} from 'vue'
import GlassProgress from '../../src/components/liquid-glass/GlassProgress.vue'
import GlassAlert from '../../src/components/liquid-glass/GlassAlert.vue'
import GlassSkeleton from '../../src/components/liquid-glass/GlassSkeleton.vue'
import GlassEmpty from '../../src/components/liquid-glass/GlassEmpty.vue'
import '../../src/styles.css'

const state = reactive({value:25,max:100,loaded:false,notice:'Pending',description:'No matches'})
document.documentElement.dataset.glassProfile = 'optical'
const icon = () => h('svg',{'aria-label':'decorative SVG'},[h('path',{d:'M1 1h8'})])
window.feedback = { update:async patch => { Object.assign(state,patch); await nextTick() }}
createApp({render:() => h('main',{class:'p-3'},[
  h(GlassProgress,{id:'progress',label:'Importing accounts',value:state.value,max:state.max}),
  h('p',{id:'pending-label'},'Checking for updates'),
  h(GlassProgress,{id:'pending','aria-labelledby':'pending-label',animated:true}),
  h(GlassAlert,{id:'static',title:'Tip'},{
    icon, default:() => 'This is not a live region.',
  }),
  h(GlassAlert,{id:'live',announce:'polite',title:state.notice,variant:'success'},{
    default:() => 'Import result', actions:() => h('button',{type:'button'},'Inspect'),
  }),
  h(GlassAlert,{id:'urgent',announce:'assertive',variant:'danger'},{
    title:() => 'Session expired',
  }),
  h(GlassEmpty,{id:'empty',title:'No results',description:state.description,announce:true},{
    icon, actions:() => h('button',{type:'button'},'Clear filters'),
  }),
  h(GlassEmpty,{id:'static-empty'},{
    title:() => h('h2','No saved items'),default:() => 'Create an item to get started.',
  }),
  h('section',{id:'results','aria-busy':!state.loaded},state.loaded ? [h('p','Loaded results')] : [
    h(GlassSkeleton,{id:'static-skeleton',width:'50%',height:'1rem'}),
    h(GlassSkeleton,{id:'pulse',variant:'circle',animated:true}),
    ...Array.from({length:50},(_,i) => h(GlassSkeleton,{key:i,variant:'rect',height:'0.5rem'})),
  ]),
])}).mount('#fixture')
