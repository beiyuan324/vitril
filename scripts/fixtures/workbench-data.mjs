import {createApp, h, nextTick, reactive} from 'vue'
import {GlassFileUpload, GlassTable} from '../../src/components/liquid-glass/index'

const columns = [
  {key:'id', label:'ID', align:'end', rowHeader:true},
  {key:'status', label:'Status', value:row => row.active ? 'Active' : 'Inactive'},
  {key:'action', label:'Action'},
]
const data = Array.from({length:144},(_,id) => ({id, active:id % 2 === 0}))
const state = reactive({disabled:false, drop:true, compact:true, empty:false, reverse:false, multiple:true})
const files = [], actions = []
let field
window.workbenchData = {
  state:async patch => { Object.assign(state,patch); await nextTick() },
  clear:() => field.clear(),
  focus:() => field.focus(),
  files,
  actions,
}
const rowKey = row => row.id
const densityPair = (name,density) => [
  h(GlassFileUpload,{label:name+' file',density}),
  h(GlassTable,{caption:name+' table',columns:columns.slice(0,1),rows:[],rowKey,density}),
]
createApp({render:() => h('main', {style:'max-inline-size:100%;padding:8px'},[
  h('fieldset',{disabled:state.disabled},[
    h(GlassFileUpload,{
      ref:value => {field = value},
      label:'Import fixture',description:'CSV or JSON, at most 8 bytes each',
      accept:'.csv, APPLICATION/JSON, image/*',multiple:state.multiple,
      drop:state.drop,maxBytes:8,maxFiles:2,density:'compact',
      onSelect:selection => files.push({
        accepted:selection.accepted.map(file => [file.name,file.size,file instanceof File]),
        rejected:selection.rejected.map(({file,reason}) => [file.name,reason]),
      }),
    }),
    h(GlassFileUpload,{label:'Off',disabled:true}),
  ]),
  h(GlassTable,{
    caption:'Accounts fixture',columns,rows:state.empty ? [] : state.reverse ? [...data].reverse() : data,
    density:state.compact ? 'compact' : 'default',rowKey,emptyText:'Nothing found',
  },{
    'cell-action':({row}) => h('button',{style:'min-inline-size:300px',onClick:() => actions.push(row.id)},`Open ${row.id}`),
  }),
  h('section',{'data-vitril-density':'compact'},[
    ...densityPair('Compact inherited'),
    ...densityPair('Default explicit','default'),
    h('div',{'data-vitril-density':'default'},[
      ...densityPair('Nested default inherited'),
      ...densityPair('Compact explicit','compact'),
      h('div',{'data-vitril-density':'compact'},densityPair('Nested compact inherited')),
    ]),
  ]),
  h('section',{'data-vitril-density':'default'},[
    ...densityPair('Default inherited'),
    h('div',{'data-vitril-density':'compact'},densityPair('Compact under default')),
  ]),
])}).mount('#fixture')
