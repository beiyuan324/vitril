import {createApp,h,nextTick,reactive,Teleport} from 'vue'
import Checkbox from '../../src/components/liquid-glass/controls/GlassCheckbox.vue'
import '../../src/styles.css'

const defaults={account:true,updates:false}
const initial=()=>({values:{...defaults},cancel:'',veto:false,override:false,disabled:false,moveLegend:false})
const apps=reactive({a:initial(),b:initial(),native:initial()})
const moving=reactive({to:'standby',checked:true,show:true})
const scope=reactive({groups:true,looseName:undefined})
function countResetCapture(target){
 const add=target.addEventListener,remove=target.removeEventListener,active=new Set()
 let added=0,removed=0
 const relevant=(type,options)=>type==='reset'&&(options===true||options?.capture)
 target.addEventListener=function(type,fn,options){
  if(relevant(type,options)&&!active.has(fn)){active.add(fn);added++}
  return add.call(this,type,fn,options)
 }
 target.removeEventListener=function(type,fn,options){
  if(relevant(type,options)&&active.delete(fn))removed++
  return remove.call(this,type,fn,options)
 }
 return ()=>({live:active.size,added,removed})
}
const people={a:[],b:[],native:[],moving:[]}
const log=(key)=>people[key]
const account='Keep session',updates='Email updates'
document.addEventListener('reset',e=>{
 const key=e.target.id?.replace('form-','')
 if(apps[key]?.cancel==='early')e.preventDefault()
},true)
const lightCapture=countResetCapture(document)
function tick(key,name){
 const state=apps[key],label=name==='account'?account:updates,id=key+'-'+name
 if(key==='native')return h('div',{id},[
  h('input',{type:'checkbox',id:id+'-field',name,defaultChecked:defaults[name]}),
  h('label',{for:id+'-field'},label),
 ])
 return h('div',{id},[
  h(Checkbox,{name,label,description:name==='account'?'Account preference':undefined,modelValue:state.values[name],
   'onUpdate:modelValue':value=>{
    log(key).push(['model',name,value])
    if(!state.veto||name!=='updates')state.values[name]=value
   }}),
 ])
}
const entries=key=>[...new FormData(document.getElementById('form-'+key))]
function group(key){
 const state=apps[key]
 return h('form',{id:'form-'+key,onReset:e=>{
  log(key).push(['reset',e.isTrusted])
  if(state.cancel==='late')e.preventDefault()
  if(state.override)state.values.account=false
 },onSubmit:e=>{e.preventDefault();log(key).push(['submit',e.isTrusted,entries(key)])},
 onInput:e=>log(key).push(['input',e.isTrusted]),onChange:e=>log(key).push(['change',e.isTrusted])},[
  h('fieldset',{disabled:state.disabled},[
   ...(state.moveLegend?[h('legend',{key:'new'},'New first legend')]:[]),
   h('legend',{key:'original'},[tick(key,'account')]),
   tick(key,'updates'),
  ]),
  h('button',{type:'submit'},'Submit '+key),
  h('button',{type:'reset'},'Reset '+key),
 ])
}
createApp({setup:()=>()=>h('main',{style:'padding:12px'},[
 ...(scope.groups?['native','a','b'].map(group):[]),
 h('form',{id:'loose-form'},[h(Checkbox,{label:'Loosely named',name:scope.looseName})]),
 h('form',{id:'form-standby'}),
 moving.show&&scope.groups&&h(Teleport,{to:'#form-'+moving.to,defer:true},[
  h(Checkbox,{id:'moving',label:'Moving preference',name:'moving',modelValue:moving.checked,
   'onUpdate:modelValue':value=>{log('moving').push(['model','moving',value]);moving.checked=value}}),
 ]),
])}).mount('#fixture')
const scopeHost=document.createElement('aside')
document.querySelector('#fixture').append(scopeHost)
const shadow=scopeHost.attachShadow({mode:'open'})
const shadowEvents=[]
shadow.addEventListener('reset',e=>{
 const checkbox=shadow.querySelector('[role=checkbox]')
 const observed={trust:e.isTrusted,owner:checkbox.form===e.target,canceled:e.defaultPrevented}
 shadowEvents.push(observed)
 setTimeout(()=>{observed.targetWasCleared=e.target===null},0)
})
const shadowCapture=countResetCapture(shadow)
const shadowState=reactive({checked:true})
const shadowApp=createApp({setup:()=>()=>h('form',[
 h(Checkbox,{name:'shadow',label:'Shadow preference',modelValue:shadowState.checked,'onUpdate:modelValue':value=>{shadowState.checked=value}}),
 h('button',{type:'reset'},'Reset shadow'),
])})
shadowApp.mount(shadow)
window.testForms={
 async set(key,patch){Object.assign(apps[key],patch);await nextTick()},
 async move(patch){Object.assign(moving,patch);await nextTick()},
 async scope(patch){Object.assign(scope,patch);await nextTick()},
 counts:()=>({light:lightCapture(),shadow:shadowCapture()}),
 shadow:()=>({checked:shadowState.checked,data:[...new FormData(shadow.querySelector('form'))]}),
 shadowEvents:()=>[...shadowEvents],
 closeShadow:()=>shadowApp.unmount(),
 clear(){Object.values(people).forEach(records=>{records.length=0})},
 read(key){
  const form=document.getElementById('form-'+key)
  const inputs=Object.fromEntries(Object.keys(defaults).map(name=>{
   const el=form.querySelector('#'+key+'-'+name+' input[type=checkbox],#'+key+'-'+name+' [role=checkbox]')
   return [name,{
    checked:el instanceof HTMLInputElement?el.checked:el.getAttribute('aria-checked')==='true',
    disabled:el.matches(':disabled'),
    mark:el instanceof HTMLInputElement?el.checked:!!el.querySelector('svg'),
   }]
  }))
  return {inputs,model:{...apps[key].values},data:entries(key),events:log(key).slice()}
 },
 moving:()=>({checked:moving.checked,events:log('moving').slice()}),
}
