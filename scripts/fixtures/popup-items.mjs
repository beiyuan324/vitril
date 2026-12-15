import {createApp,h,reactive,nextTick} from 'vue'
import Select from '../../src/components/liquid-glass/GlassSelect.vue'
import Menu from '../../src/components/liquid-glass/GlassMenu.vue'
import Dropdown from '../../src/components/liquid-glass/GlassDropdownMenu.ts'
import Dialog from '../../src/components/liquid-glass/GlassDialog.vue'
import '../../src/styles.css'

const state=reactive({value:'b',disable:'x',names:'axbc',blocked:false,locked:false,checked:false,checkDisabled:false,checkVisible:true,submenu:false,stretch:false,radio:'a',actions:[],changes:[]})
window.pickers={
 set:async change=>{ Object.assign(state,change);await nextTick() },
 read:()=>({value:state.value,form:[...new FormData(document.querySelector('form'))],checked:state.checked,actions:state.actions,changes:state.changes}),
}
const labels={a:'Alpha',x:'Excluded',b:'Bravo',c:'Charlie'}
const options=()=>state.names.split('').map(v=>({label:labels[v],value:v,disabled:state.disable.includes(v)}))
const picker=(label,name)=>h(Select,{label,name,options:options(),modelValue:state.value,placeholder:'Choose',defaultValue:'a',disabled:state.blocked,'onUpdate:modelValue':v=>{state.value=v;state.actions.push('choose '+v)}})
const menu=()=>h(state.stretch?Dropdown:Menu,{label:'Actions',items:[
 {id:'alpha',label:'Edit',action:()=>state.actions.push('edit')},
 {id:'disabled',label:'Hidden action',disabled:true,action:()=>state.actions.push('bad')},
 ...state.checkVisible ? [{kind:'checkbox',id:'show',label:'Show details',checked:state.checked,disabled:state.checkDisabled,change:v=>{state.checked=v;state.actions.push('details '+v)}}]:[],
 {kind:'radio',id:'lang',value:state.radio,change:v=>{state.radio=v;state.actions.push('radio '+v)},items:options().map(o=>({id:o.value,label:o.label,disabled:o.disabled}))},
 ...state.submenu ? [{kind:'sub',id:'move',label:'Move',items:options().map(o=>({id:o.value,label:o.label,disabled:o.disabled,action:()=>state.actions.push('move '+o.value)}))}]:[],
 {id:'end',label:'Done',action:()=>state.actions.push('done')},
]})
createApp({setup:()=>()=>h('form',{style:'margin:16px',onChange:e=>state.changes.push([e.target.tagName,e.target.name,e.target.value])},[
 h('button',{type:'button'},'Before'),
 h('fieldset',{disabled:state.locked},[h('fieldset',null,[picker('Role','role')])]),
 h(Select,{label:'Default',options:options(),defaultValue:'c',name:'initial',placeholder:'Pick one'}),
 menu(),
 h(Dialog,{trigger:'Dialog',title:'Choose roles'},{default:()=>[picker('Inside'),h('button',{type:'button'},'Later')],close:()=>['Close']}),
 h('button',{type:'button'},'After')
])}).mount('#fixture')
