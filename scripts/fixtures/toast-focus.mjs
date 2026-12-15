import {createApp,h} from 'vue'
import GlassToaster from '../../src/components/liquid-glass/GlassToaster.vue'
import GlassDialog from '../../src/components/liquid-glass/GlassDialog.vue'
import {createToaster} from '../../src/components/liquid-glass/toast'
import '../../src/styles.css'

const page=createToaster({duration:Infinity}), nested=createToaster({duration:Infinity})
const events=[]
function send(queue){
 queue('Export ready',{
  action:{label:'Undo',onAction:()=>events.push('undo')},
  cancel:{label:'Keep',onCancel:()=>events.push('keep')},
 })
}
window.notifications={page,nested,events}
createApp({render:()=>[
 h('button',{id:'export',onClick:()=>send(page)},'Export'),
 h(GlassToaster,{toaster:page,title:'Page',gather:false}),
]}).mount('#fixture')

const root=document.createElement('div')
document.body.appendChild(root)
createApp({render:()=>[
 h('button',{id:'other'},'Other'),
 h(GlassDialog,{trigger:'Open',title:'Edit'},{
  default:()=>[
   h('input',{id:'name'}),
   h('button',{id:'send',onClick:()=>send(nested)},'Send'),
   h(GlassToaster,{toaster:nested,title:'Nested',side:'bottom',shortcut:'F7',gather:false}),
  ],
  close:()=>'Close',
 }),
]}).mount(root)
