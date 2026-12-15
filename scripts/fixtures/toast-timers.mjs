import { createApp, h, watch } from 'vue'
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
createApp({render:() => h(GlassToaster, {toaster:window.notes, gather:false})}).mount('#fixture')
