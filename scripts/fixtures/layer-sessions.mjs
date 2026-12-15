import {createApp,h,nextTick,reactive} from 'vue'
import Dialog from '../../src/components/liquid-glass/GlassDialog.vue'
import Popover from '../../src/components/liquid-glass/GlassPopover.vue'
import Search from '../../src/components/liquid-glass/GlassSearch.vue'
import Menu from '../../src/components/liquid-glass/GlassMenu.vue'
import '../../src/styles.css'

const state=reactive({dialog:false,popover:false,modal:true,defer:false,prevent:false,disabled:false})
let finish,request
const events=[]
const binding=name=>({
 open:state[name],disabled:state.disabled,
 'onUpdate:open':value=>{
  events.push([name,value])
  if(state.defer)request=()=>{state[name]=value}
  else state[name]=value
 },
})
const fields=name=>[
 h('input',{'aria-label':name+' field',onKeydown:e=>{
  if(e.key==='Escape'&&e.isComposing)events.push(['composition',e.isTrusted])
  if(state.prevent&&['Escape','.'].includes(e.key))e.preventDefault()
 }}),
 h(Search,{label:name+' search',layers:[{value:'fruit',label:'Fruit',items:[{value:'a',label:'Apple'}]}]}),
 h(Menu,{label:name+' menu',items:[{id:'a',label:'Alpha'},{id:'b',label:'Bravo'}]}),
]
window.layers={
 read:()=>({...state,events}),
 set:async changes=>{Object.assign(state,changes);await nextTick()},
 accept:async()=>{request();await nextTick()},
 finish:async()=>{finish();await nextTick();await nextTick()},
}
createApp({setup:()=>()=>h('div',[
 h(Dialog,{...binding('dialog'),trigger:'Dialog',title:'Edit item',modal:state.modal,trapFocus:true},{
  default:()=>fields('Dialog'),
  footer:({close})=>h('button',{type:'button',onClick:async()=>{
   await new Promise(resolve=>{finish=resolve})
   events.push(['saved',true])
   close()
  }},'Save'),
  close:()=>'Cancel',
 }),
 h(Popover,{...binding('popover'),label:'Popover',over:'none',sideOffset:4},{
  default:()=>fields('Popover'),
  close:()=>'Done',
 }),
 h('button',{type:'button',id:'after'},'After'),
])}).mount('#fixture')
