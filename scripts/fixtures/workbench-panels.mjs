import {createApp,h,ref} from 'vue'
import GlassAccordion from '../../src/components/liquid-glass/GlassAccordion.vue'
import GlassDialog from '../../src/components/liquid-glass/GlassDialog.vue'
import GlassPopover from '../../src/components/liquid-glass/GlassPopover.vue'
import '../../src/styles.css'

const edits=ref(0)
const items=[{value:'a',label:'Accounts',description:'Account summary'},{value:'d',label:'Disabled',disabled:true},{value:'b',label:'Reports',description:'Report summary'}]
createApp({render:()=>h('main',{style:'padding:12px'},[
 h('section',{id:'tiles'},[
  h(GlassAccordion,{variant:'tiles',items},{
   title:({item})=>h('strong',item.label+' title'),
   status:({open})=>h('span',open?'Expanded':'Collapsed'),
   'header-actions':({item})=>h('button',{type:'button','aria-label':'Edit '+item.label,disabled:item.disabled,onClick:()=>edits.value++},'Edit'),
  }),
  h('output',String(edits.value)),
 ]),
 h('section',{id:'pills'},[
  h(GlassAccordion,{items:[items[0]]},{
   title:({item})=>h('strong',item.label+' pill'),
   status:()=>h('span','Ready'),
  }),
 ]),
 h(GlassDialog,{trigger:'Open outer',title:'Outer Dialog'},{
  default:()=>h(GlassPopover,{label:'Open tools',iconOnly:true,width:'380px',density:'compact',over:'none',align:'start',sideOffset:4},{
   trigger:()=>h('span','⚙'),
   default:()=>h('input',{'aria-label':'Tool query'}),
   close:()=> 'Close tools',
  }),
  close:()=> 'Close outer',
 }),
])}).mount('#fixture')
