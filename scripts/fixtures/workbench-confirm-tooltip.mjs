import { createApp, h, ref } from 'vue'
import { GlassButton, GlassConfirmDialog, GlassDialog, GlassTooltip } from '../../src/components/liquid-glass'
import '../../src/styles.css'

const confirmOpen = ref(false), mode = ref('pending'), calls = ref(0), errors = ref(0), taps = ref(0)
let resolveAction, rejectAction
window.workbenchActions = {
 mode(value) { mode.value = value },
 resolve(value) { resolveAction(value) },
 reject() { rejectAction(new Error('fixture error with no visible internals')) },
 open(value) { confirmOpen.value = value },
}
const confirmAction = () => {
 calls.value++
 if (mode.value === 'ok') return true
 if (mode.value === 'stay') return false
 return new Promise((resolve, reject) => {
   resolveAction = resolve
   rejectAction = reject
 })
}
const button = (text, props={}) => h('button', {type:'button', ...props}, text)
const tooltip = (text, label, props={}) => h(GlassTooltip,{text,delayDuration:50,...props}, {
 default:() => h(GlassButton,{variant:'ghost',iconOnly:true,onClick:()=>taps.value++},{
  default:()=>label, icon:()=>h('span', 'ⓘ'),
 }),
})
createApp({setup:()=>()=>h('main', {style:'display:grid;gap:10px;padding:20px;justify-items:start'}, [
 button('Page start'),
 tooltip('Download your report', 'Download'),
 tooltip('This explanation is disabled', 'Disabled hint', {disabled:true}),
 h(GlassDialog,{trigger:'Open workbench',title:'Workbench',description:'Synthetic data',stack:true},{
  default:()=>[
   tooltip('Export options', 'Export'),
   h(GlassConfirmDialog,{
    open:confirmOpen.value, 'onUpdate:open':value=>confirmOpen.value=value,
    title:'Delete the row?',description:'A single synthetic row will be removed.',
    trigger:'Delete row',confirmLabel:'Delete now',cancelLabel:'Keep row',pendingLabel:'Deleting',
    confirmAction,variant:'danger',onConfirmError:()=>errors.value++,
   }),
  ],
 }),
 h('output',{id:'counts'}, `${calls.value}:${errors.value}:${taps.value}`),
])}).mount('#fixture')
