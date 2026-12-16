import {createApp,h} from 'vue'
import GlassSearch from '../../src/components/liquid-glass/GlassSearch.vue'
import '../../src/styles.css'

let started=0,deliver
const actions=[]
const layers=[{value:'local',label:'Catalog',items:[
 {value:'alpha',label:'Alpha note'},{value:'alpine',label:'Alpine map'},{value:'alps',label:'Track Alps paper'},
],search(query){
 started++
 return new Promise(resolve=>{deliver=()=>resolve(query==='Al'?[{value:'unique',label:'Al draft'}]:[])})
}}]
window.searchEditing={count:()=>started,deliver:()=>deliver(),actions}
createApp({render:()=>h('main',{style:'padding:20px;width:320px'},[
 h('input',{'aria-label':'Plain input'}),
 h(GlassSearch,{label:'Search records',layers,onAction:item=>actions.push(item.value)}),
 h('button',{type:'button'},'Next'),
])}).mount('#fixture')
