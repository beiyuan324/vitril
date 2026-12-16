import {createApp,h,nextTick,reactive} from 'vue'
import GlassMenu from '../../src/components/liquid-glass/GlassMenu.vue'
import GlassDropdownMenu from '../../src/components/liquid-glass/GlassDropdownMenu.ts'
import '../../src/styles.css'

const flags=reactive({locked:false,claimed:false,stretch:false})
const actions=[],capture=[]
document.addEventListener('keydown',event=>{
 if(flags.claimed && event.target instanceof Element && event.target.closest('[role=menu]') &&
    ['Enter',' '].includes(event.key)){
  capture.push([event.key,event.isTrusted,event.ctrlKey])
  event.preventDefault()
 }
},true)
window.menuKeyboard={
 set:async patch=>{Object.assign(flags,patch);await nextTick()},
 read:()=>({actions:actions.slice(),capture:capture.slice()}),
}
const perform=id=>()=>actions.push(id)
const rows=()=>[
 {id:'alpha',label:'Alpha parent',action:perform('parent')},
 {id:'move',kind:'sub',label:'Move files',items:[
  {id:'disabled',label:'Archive blocked',disabled:true,action:perform('disabled')},
  {id:'archive',label:'Archive folder',disabled:flags.locked,action:perform('archive')},
  {id:'backup',label:'Backup folder',disabled:flags.locked,action:perform('backup')},
 ]},
 {id:'done',label:'Done',action:perform('done')},
]
createApp({render:()=>h('main',{style:'padding:16px;display:flex;gap:12px'},[
 h('button',{type:'button'},'Before'),
 h(flags.stretch?GlassDropdownMenu:GlassMenu,{key:flags.stretch?'stretch':'grow',label:'Workspace actions',items:rows()}),
 h('button',{type:'button',onClick:perform('outside')},'After'),
])}).mount('#fixture')
