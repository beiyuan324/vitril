import {createApp, h, nextTick, reactive} from 'vue'
import GlassDateReel from '../../src/components/liquid-glass/GlassDateReel.vue'
import '../../src/styles.css'

const props = reactive({mode:'time', value:'09:30', min:'09:20', max:'10:40', step:5, accept:true})
const events = []
window.deadline = {
 configure: async patch => {
  events.length = 0
  Object.assign(props, patch)
  await nextTick()
 },
 read: () => ({
  value:props.value, form:new FormData(document.querySelector('form')).get('when'), events:events.slice(),
 }),
}
createApp({
 render: () => h('form', [
  h(GlassDateReel, {
   name:'when', label:'Deadline', intro:false, locale:'en-US', hourCycle:24,
   mode:props.mode, modelValue:props.value, min:props.min, max:props.max, minuteStep:props.step,
   'onUpdate:modelValue':value => { events.push(value); if (props.accept) props.value = value },
  }),
 ]),
}).mount('#fixture')
