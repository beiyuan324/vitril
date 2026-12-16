import { createApp, h, shallowRef, watch } from 'vue'
import { createToaster, GlassToaster } from '../../src/components/liquid-glass'
import '../../src/styles.css'

window.notes = createToaster()
window.makeNotes = createToaster
window.traceClear = () => {
 const queue = createToaster()
 for (let i=0; i<10; i++) {
  queue.success('Saved')
  queue.loading('Pending')
  queue.warning('Retry')
 }
 const sizes = []
 const stop = watch(queue.items, items => sizes.push(items.length), {flush:'sync'})
 queue.clear()
 queue.clear()
 queue.dismiss()
 stop()
 return sizes
}
window.traceDismiss = () => {
 const queue = createToaster(), sizes = []
 const stop = watch(queue.items, items => {
  sizes.push(items.length)
  if (items[0]?.type === 'success') queue.clear()
 }, {flush:'sync'})
 queue.success('First')
 const id = queue.loading('Second')
 queue.update(id,{type:'success'})
 stop()
 return sizes
}
const details=shallowRef(false)
window.addEventListener('hashchange',()=>{details.value=location.hash==='#details'})
createApp({render:()=>h('main',{style:'padding:16px'},[
 h('button',{type:'button',onClick:()=>window.notes.pause()},'Pause queue'),
 h('button',{type:'button',onClick:()=>window.notes.resume()},'Resume queue'),
 h('a',{href:details.value?'#list':'#details'},details.value?'Return to list':'Open details'),
 h('h1',details.value?'Details':'List'),
 details.value?null:h(GlassToaster,{toaster:window.notes,gather:false}),
])}).mount('#fixture')
