import {createApp,h} from 'vue'
import {GlassButton,GlassDialog,GlassFileUpload,GlassSelect,GlassTable,GlassTooltip} from '../../packages/vue/dist/index.js'

const pair = (label,density)=>[
 h(GlassFileUpload,{label:label+' file',density}),
 h(GlassTable,{caption:label+' table',columns:[{key:'id',label:'ID'}],rows:[],rowKey:row=>row.id,density}),
]
const items=[{value:'a',label:'First option'},{value:'b',label:'Second option'}]
const controls = (label,density,size)=>[
 h(GlassSelect,{label:label+' select',density,defaultValue:'a',options:items}),
 h(GlassButton,{density,size,renderGlass:false},()=>label+' button'),
]
createApp({render:()=>[
 h(GlassDialog,{trigger:'Show',title:'Workbench dialog',description:'Dialog guidance'},{
  default:()=>[
   h('div',{class:'workbench-surface'},'Panel'),
   h(GlassTooltip,{text:'Supplemental hint',delayDuration:40},{
    default:()=>h('button',{type:'button'},'Help'),
   }),
  ],
  close:()=>'Done',
 }),
 ...pair('Root density'), ...controls('Root density'),
 ...controls('Root explicit default','default'), ...controls('Root explicit size','compact','lg'),
 h(GlassButton,{asChild:true,renderGlass:false},()=>h('a',{href:'#fixture'},'Inherited link')),
 h(GlassButton,{iconOnly:true,renderGlass:false},{icon:()=>h('span','○'), default:()=>'Inherited icon button'}),
 h('section',{'data-vitril-density':'default'},[
  ...pair('Local default'), ...pair('Force compact','compact'),
  ...controls('Local default'), ...controls('Force compact','compact'),
  h('div',{'data-vitril-density':'compact'},[
   ...pair('Local compact'), ...pair('Force default','default'),
   ...controls('Local compact'),
  ]),
 ]),
]}).mount('#mount')
