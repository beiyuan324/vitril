import {createApp,h,ref,nextTick} from 'vue'
import GlassSearch from '../../src/components/liquid-glass/GlassSearch.vue'
import GlassButton from '../../src/components/liquid-glass/GlassButton.vue'
import GlassActionButton from '../../src/components/liquid-glass/GlassActionButton.tsx'
import GlassSlideToConfirm from '../../src/components/liquid-glass/GlassSlideToConfirm.tsx'
import '../../src/styles.css'

// The demo has fast actions. A consumer can keep one pending across edits,
// resets and unmounts. Let the browser test choose exactly when each settles.
const generation=ref(0), disabled=ref(false), mounted=ref(true)
const asReset=ref(false)
const jobs=[], trace={starts:[],turns:0,errors:0,confirmations:0,clicks:[],resets:0}
const defer=label=>new Promise((resolve,reject)=>{
 trace.starts.push(label)
 jobs.push({resolve,reject})
})
window.controls={
 trace, reset:()=>generation.value++, disable:value=>disabled.value=value, hide:()=>mounted.value=false,
 showReset:()=>{asReset.value=true;mounted.value=true},
 settle:async fail=>{
  const job=jobs.shift()
  if(fail)job.reject(new Error('Action failed'))
  else job.resolve()
  await new Promise(resolve=>setTimeout(resolve,0))
  await nextTick()
 },
}
const layers=[{value:'people',label:'People',items:[
 {value:'ada',label:'Ada'},{value:'grace',label:'Grace'},{value:'disabled',label:'Disabled',disabled:true},
]}]
createApp({
 setup:()=>()=>h('main',{style:'width:340px;padding:20px'},[
  h(GlassSearch,{layers,label:'Search',onAction:item=>defer(item.label)}),
  asReset.value?h('form',{id:'editor',onReset:()=>trace.resets++},[
   h('input',{'aria-label':'Draft',defaultValue:'Initial'}),
  ]):null,
  mounted.value?h(GlassActionButton,{
   ...(asReset.value?{type:'reset',form:'editor'}:{}),
   label:'Commit',pendingLabel:'Working',successLabel:'Done',errorLabel:'Retry',resetKey:generation.value,
   onAction:()=>defer('action'),onActionError:()=>trace.errors++,
   sweep:{change:()=>trace.turns++},
  }):null,
  h(GlassSlideToConfirm,{label:'Slide',disabled:disabled.value,onConfirm:()=>trace.confirmations++}),
  ...['Delegated','Plain'].map(label=>h(GlassButton,{
   asChild:label==='Delegated',disabled:disabled.value,action:()=>defer(label),
   onClick:()=>trace.clicks.push(label),
  },{default:()=>label==='Delegated'
   ?h('button',{type:'button',onClick:()=>trace.clicks.push('child')},label)
   :label})),
 ]),
}).mount('#fixture')
