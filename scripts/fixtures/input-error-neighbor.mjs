import {createApp,h,nextTick,reactive} from 'vue'
import GlassInput from '../../src/components/liquid-glass/GlassInput.vue'
import '../../src/styles.css'

const state=reactive({value:'',explicit:false})
const events=[]
createApp({setup:()=>()=>h('section',{style:{padding:'1rem'}},[
 h('form',{onSubmit:e=>e.preventDefault()},[
  h('button',{type:'button',onClick:()=>{state.explicit=true}},'Report server error'),
  h('button',{type:'submit',style:{marginInlineStart:'1rem'}},'Check title'),
  h('div',{style:{lineHeight:'0',marginBlockStart:'1rem'}},[
   h(GlassInput,{id:'title',name:'title','aria-label':'Title',required:true,clearable:false,shake:false,hideAfter:0,style:{width:'232px'},
    modelValue:state.value,'onUpdate:modelValue':text=>{state.value=text},invalid:state.explicit,
    error:state.explicit?'Title already exists':'A title is required'}),
  ]),
 ]),
 h('form',{id:'neighbor',onSubmit:e=>{
  e.preventDefault()
  events.push({type:'submit',trust:e.isTrusted,payload:[...new FormData(e.currentTarget,e.submitter)]})
 }},[
  h('button',{type:'submit',name:'action',value:'send',style:{display:'flex',width:'232px',height:'42px',alignItems:'center',justifyContent:'start',paddingInline:'10px',
   background:'#1264a3',color:'#fff',borderRadius:'8px'}},[h('span',{'data-submit-label':''},'Send')]),
 ]),
])}).mount('#fixture')
window.fixture={
 prepare:async kind=>{
  state.explicit=false
  state.value='Valid title'
  await nextTick()
  if(kind==='native')state.value=''
  await nextTick()
 },
 clear:()=>{events.length=0},
 read:()=>events.slice(),
}
