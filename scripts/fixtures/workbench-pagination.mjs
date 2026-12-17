import {createApp,h,reactive,nextTick} from 'vue'
import GlassPagination from '../../src/components/liquid-glass/GlassPagination.vue'
import '../../src/styles.css'
const state=reactive({page:1,total:100,nearby:undefined,density:'compact'})
const changes=[]
window.pageFixture={
  set:async patch => { Object.assign(state,patch); await nextTick() },
  changes:()=>[...changes],
}
createApp({render:() => h('form',{style:'padding:8px',onSubmit:event => { event.preventDefault(); changes.push('submit') }},[
 h(GlassPagination,{label:'Pages',nextLabel:'Next',previousLabel:'Previous',pageLabel:n=>'Page '+n,
    pageCount:state.total,nearby:state.nearby,density:state.density,modelValue:state.page,'onUpdate:modelValue':page => { changes.push(page); state.page=page }}),
])}).mount('#fixture')
