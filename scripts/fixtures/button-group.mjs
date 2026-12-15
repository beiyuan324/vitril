import {createApp,h,reactive,nextTick} from 'vue'
import {GlassButtonGroup as Group,GlassButtonGroupItem as Item,GlassButtonGroupSeparator as Sep} from '../../src/components/liquid-glass/GlassButtonGroup.tsx'
import Menu from '../../src/components/liquid-glass/GlassMenu.vue'
import Popover from '../../src/components/liquid-glass/GlassPopover.vue'
import '../../src/styles.css'

const s=reactive({blocked:false,inner:false,disabled:'',orientation:'horizontal',loop:true,rtl:false,reveal:'Undo',show:true,grouped:false,menuBlocked:false,submenu:true,menu:false})
const events=[]
const log=value=>()=>events.push(value)
const action=(id,label)=>h(Item,{key:id,'data-key':id,disabled:s.disabled.includes(id),onClick:log(id)},{default:()=>label})
const body=()=>[
 action('b','Bold'),h(Sep),action('i','Italic'),
 h(Item,{key:'l','data-key':'l',asChild:true,disabled:s.disabled.includes('l'),onClick:log('outer')},{
  default:()=>h('a',{href:'#destination',onClick:log('inner')},'Link'),
 }),
 s.show&&h(Item,{key:'u','data-key':'u',reveal:s.reveal,onClick:log('undo')},{default:()=>'↶'}),
]
const group=()=>h(Group,{'aria-label':'Actions',disabled:s.blocked,orientation:s.orientation,loop:s.loop,dir:s.rtl?'rtl':'ltr'},{
 default:()=>s.grouped?[h(Group,{disabled:s.inner},{default:body}),h(Group,null,{default:()=>[action('z','Last control')]})]:body(),
})
const menu=()=>h(Menu,{label:'Menu',open:s.menu,'onUpdate:open':v=>{s.menu=v;events.push('menu:'+v)},items:[
 {id:'edit',label:'Edit',action:log('edit')},
 ...s.submenu?[{id:'more',label:'Move',kind:'sub',items:[{id:'project',label:'Project',action:log('project')}]}]:[],
 {id:'last',label:'Last',action:log('last')},
]},{
 anchor:({trigger})=>h(Group,{'aria-label':'Inbox',disabled:s.menuBlocked,orientation:s.orientation},{default:()=>[
  action('r','Reply'),
  h(trigger,{asChild:true},{default:()=>h(Item,{'aria-label':'More','data-key':'m'},{default:()=>'…'})}),
  action('s','Send'),
 ]}),
})
window.groupTest={set:async change=>{Object.assign(s,change);await nextTick()},read:()=>({events,hash:location.hash}),reset:()=>events.splice(0)}
createApp({setup:()=>()=>h('div',{style:'padding:10px'},[
 h('button',{type:'button',id:'before'},'Before'),h('div',[group()]),
 h('button',{type:'button',id:'after'},'After'),h('div',[menu()]),
 h(Popover,{label:'Open',sideOffset:8},{default:()=>h(Group,{'aria-label':'In popover'},{default:()=>[
  action('a','Play'),h(Item,{reveal:'Expand'},{default:()=>'+'}),
 ]})}),
])}).mount('#fixture')
