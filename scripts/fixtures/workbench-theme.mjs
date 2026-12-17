import {createApp,h,ref} from 'vue'
import {GlassButton,GlassDialog,GlassFileUpload,GlassSelect,GlassTable,GlassTooltip,GlassToaster,createToaster} from '../../packages/vue/dist/index.js'

const pair = (label,density)=>[
 h(GlassFileUpload,{label:label+' file',density}),
 h(GlassTable,{caption:label+' table',columns:[{key:'id',label:'ID'}],rows:[],rowKey:row=>row.id,density}),
]
const items=[{value:'a',label:'First option'},{value:'b',label:'Second option'}]
const controls = (label,density,size)=>[
 h(GlassSelect,{label:label+' select',density,defaultValue:'a',options:items}),
 h(GlassButton,{density,size,renderGlass:false},()=>label+' button'),
]
if(document.getElementById('mount')) createApp({render:()=>[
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

// A second package-only host exercises CSS in isolation from a site's resets.
if(document.getElementById('narrow')){
 const queue=createToaster({duration:Infinity})
 const ascii='A'.repeat(40), chinese='分组'.repeat(20)
 const options=[ascii,chinese,...Array.from({length:12},(_,i)=>'Item '+i),'Last'].map((label,value)=>({label,value}))
 const choice=ref(0), open=ref(false)
 createApp({render:()=>[
  h('div',{style:'display:flex;width:150px'},[
   h(GlassSelect,{label:'Group',hideLabel:true,density:'compact',options,modelValue:choice.value,
    'onUpdate:modelValue':value=>choice.value=value}),
  ]),
  h('button',{onClick:()=>open.value=true},'Details'),
  open.value&&h(GlassDialog,{open:true,showTrigger:false,title:ascii,description:ascii,trigger:'Record',scrollLabel:'Content',
    'onUpdate:open':value=>open.value=value},{
   default:()=>h('div',{style:'height:560px'},'Long form'),close:()=>'Close'
  }),
  h('button',{onClick:()=>{queue.error(ascii,{description:ascii});queue.error(ascii,{description:ascii})}},'Notify'),
  h(GlassToaster,{toaster:queue,gather:false}),
 ]}).mount('#narrow')
}
