import {createApp,h,nextTick,reactive} from 'vue'
import Switch from '../../src/components/liquid-glass/controls/GlassSwitch.vue'
import '../../src/styles.css'

const state=reactive({glass:false,native:false,outer:false,inner:true,earlier:false,shown:true})
const changes=[]
function update(name,value){state[name]=value;changes.push([name,value])}
window.nestedSwitches={
 set:async patch=>{Object.assign(state,patch);await nextTick();await nextTick()},
 read:()=>({values:[state.glass,state.native],form:Object.fromEntries(new FormData(document.querySelector('form'))),changes:changes.slice()}),
 clear:()=>changes.splice(0),
}
createApp({render:()=>h('form',{style:'margin:8px'},[
 h('button',{type:'button',id:'before'},'Before'),
 state.shown?h('fieldset',{id:'outer',disabled:state.outer},[
  h('legend','Outer'),
  h('fieldset',{id:'inner',disabled:state.inner},[
   state.earlier?h('legend',{key:'earlier'},'An earlier legend'):null,
   h('legend',{key:'toggles'},[
    h('label',{class:'inline-flex items-center gap-2'},[
     h('span',{id:'glass-label'},'Glass caption'),
     h(Switch,{name:'glass',label:'','aria-label':'Glass nested',modelValue:state.glass,'onUpdate:modelValue':v=>update('glass',v)}),
    ]),
    h('label',{class:'inline-flex items-center gap-2'},[
     h('span',{id:'native-label'},'Native caption'),
     h('button',{type:'button',role:'switch','aria-label':'Native nested','aria-checked':state.native,onClick:()=>update('native',!state.native)},'Native'),
     state.native?h('input',{type:'hidden',name:'native',value:'on'}):null,
    ]),
   ]),
  ]),
 ]):null,
 h('button',{type:'button',id:'after'},'After'),
])}).mount('#fixture')
