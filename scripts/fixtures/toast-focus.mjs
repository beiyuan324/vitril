import {createApp,h,ref} from 'vue'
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
const unavailable=ref('')
const field=id=>h('div',{hidden:unavailable.value==='hidden',inert:unavailable.value==='inert'},[
 h('input',{id,disabled:unavailable.value==='disabled'}),
])
window.notifications={page,nested,events,unavailable}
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
   field('name'),
   h('button',{id:'send',onClick:()=>send(nested)},'Send'),
   h(GlassDialog,{trigger:'Details',title:'Details'},{default:()=>field('detail'),close:()=>'Done'}),
   h(GlassToaster,{toaster:nested,title:'Nested',side:'bottom',shortcut:'F7',gather:false}),
  ],
  close:()=>'Close',
 }),
]}).mount(root)
