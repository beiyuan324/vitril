import {createApp, h, nextTick, reactive} from 'vue'
import {Checkbox, GlassSelect} from '../../src/components/liquid-glass/index'
import '../../src/styles.css'

const options = [
  {value:0, label:'Zero'},
  {value:1, label:'Unavailable', disabled:true},
  {value:'0', label:'Text zero'},
  {value:'', label:'All'},
]
const state = reactive({store:null, ids:[0], mixed:true, cancel:false, replace:false, veto:false})
const changes = [], updates = []
const check = (label,value,extra={}) => h(Checkbox,{
  label, value, name:'ids', modelValue:state.ids, ...extra,
  'onUpdate:modelValue':ids => {
    updates.push(ids)
    if (!state.veto) state.ids = ids
  },
})
window.choices = {
  add:value => state.ids.push(value),
  set:async patch => { Object.assign(state,patch); await nextTick() },
  data:() => {
    const form = new FormData(document.getElementById('choices'))
    return {store:state.store, ids:state.ids, changes, updates, fields:[...form]}
  },
}
createApp({render:() => h('form',{
  id:'choices', style:'display:grid;gap:8px;padding:16px',
  onChange:event => changes.push([event.target.name,event.target.value]),
  onReset:event => {
    if (state.cancel) event.preventDefault()
    if (state.replace) { state.ids = ['0']; state.store = 0 }
  },
},[
  h(GlassSelect,{label:'Store', name:'store', options, hideLabel:true, placeholder:'Pick', density:'compact',
    modelValue:state.store, 'onUpdate:modelValue':value => { if (!state.veto) state.store = value }}),
  h(GlassSelect,{label:'Default', options, defaultValue:0}),
  check('Number',0),
  check('Text','0'),
  check('Blank',''),
  check('Disabled',1,{disabled:true}),
  h(Checkbox,{label:'Master',name:'all',modelValue:false,indeterminate:state.mixed}),
  h(Checkbox,{label:'Bare',modelValue:''}),
  h(Checkbox,{label:'Standalone'}),
  h('button',{type:'reset'},'Reset'),
])}).mount('#fixture')
