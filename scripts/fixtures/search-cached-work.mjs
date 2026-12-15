import {createApp,h,reactive} from 'vue'
import GlassSearch from '../../src/components/liquid-glass/GlassSearch.vue'
import '../../src/styles.css'

let finish
let started=0,aborted=0
const local=Array.from({length:4096},(_,i)=>({value:'entry'+i,label:'Entry '+i}))
const answer=Array.from({length:32},(_,i)=>({value:'result'+i,label:'Xylophone '+i}))
const chosen=reactive({value:'chosen',label:'Otherx keep'})
const layers=[{
 value:'catalog',label:'Catalog',items:[
  {value:'first',label:'Prefixx'},
  chosen,
  ...local,
 ],
 search(query,signal){
  started++
  signal.addEventListener('abort',()=>aborted++,{once:true})
  return new Promise(resolve=>{finish=()=>resolve(query==='x'?answer:[])})
 },
}]
window.cachedWork={
 deliver:()=>finish(), api:()=>({started,aborted}),
 rename:()=>{chosen.label='New name'},
}
createApp({render:()=>h('main',{style:'padding:1rem'},[
 h('button',{type:'button'},'Previous'),
 h(GlassSearch,{layers,label:'Catalog search',limit:40,onAction:item=>document.querySelector('output').textContent=item.value}),
 h('button',{type:'button'},'Next'),h('output'),
])}).mount('#fixture')
