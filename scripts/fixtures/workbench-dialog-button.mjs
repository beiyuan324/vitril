import {createApp,h,ref} from 'vue'
import GlassButton from '../../src/components/liquid-glass/GlassButton.vue'
import GlassDialog from '../../src/components/liquid-glass/GlassDialog.vue'
import '../../src/styles.css'

const locked=ref(true), open=ref(false), saves=ref(0)
const icon=()=>h('span','+')
let finish, savedClose
createApp({
 setup:()=>()=>h('main',{style:'min-height:180vh;padding:16px'},[
  h(GlassButton,{variant:'primary',action:()=>{
   saves.value++
   return new Promise(resolve=>{finish=resolve})
  }},()=> 'Save'),
  h('output',String(saves.value)),
  h('button',{onClick:()=>finish?.()},'Resolve'),
  h(GlassButton,{variant:'danger',density:'compact',iconOnly:true,disabled:true},
    {icon,default:()=> 'Remove'}),
  h(GlassButton,{variant:'ghost',density:'compact',size:'lg',asChild:true,iconOnly:true},
    {icon,default:()=> h('a',{href:'#add'},'Add')}),
  h(GlassButton,{iconOnly:true,'aria-label':'Inspect'},icon),
  h(GlassDialog,{
    trigger:'Edit',open:open.value,'onUpdate:open':v=>open.value=v,
    maxWidth:'36rem',scrollLabel:'Editor',closeOnEscape:!locked.value,closeOnOutside:!locked.value,
  },{
   title:()=>h('strong','Account settings'),
   description:()=>h('em','Edit profile'),
   default:()=>[
    h(GlassDialog,{trigger:'More',title:'Confirm'},{
     default:()=>[h('input',{'aria-label':'Confirm text'}),h('button',{disabled:true},'Disabled'),
       h('button',{hidden:true},'Hidden'),h('details', [h('summary','Details'),h('button','Folded')])],
     close:()=> 'Cancel',
    }),
    h('button',{onClick:()=>{locked.value=!locked.value}},locked.value?'Unlock':'Lock'),
    h('button',{onClick:()=>savedClose?.()},'Replay'),
    h('div',{style:'height:1200px'},'Long form'),
   ],
   footer:({close})=>h(GlassButton,{variant:'primary',onClick:()=>{savedClose=close;close()}},()=> 'Done'),
  }),
  h(GlassDialog,{trigger:'Delete',title:'Delete item?',alert:true},{close:()=> 'Keep'}),
 ]),
}).mount('#fixture')
