import {createApp,h,ref,nextTick,TransitionGroup} from 'vue'
import {GlassButtonGroup as Group,GlassButtonGroupItem as Item} from '../../src/components/liquid-glass/GlassButtonGroup.tsx'
import '../../src/styles.css'

const ids=ref(['a','b','c']),leaving=[]
const row=key=>h(Item,{key,'data-key':key,hidden:key==='hidden',inert:key==='inert',style:key==='none'?'display:none':null},{default:()=>key})
window.toolbarList={
 set:async value=>{ids.value=value;await nextTick()},
 finish:async()=>{leaving.splice(0).forEach(done=>done());await nextTick()},
}
createApp({render:()=>h('div',[
 h('button',{id:'before'},'Before'),
 h(Group,{'aria-label':'Actions'},{
  default:()=>h(TransitionGroup,{css:false,onLeave:(_,done)=>leaving.push(done)},{default:()=>ids.value.map(row)}),
 }),
 h('button',{id:'after'},'After'),
])}).mount('#fixture')
