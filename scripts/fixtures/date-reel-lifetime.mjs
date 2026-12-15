import { createApp, h, nextTick, reactive } from 'vue'
import GlassDateReel from '../../src/components/liquid-glass/GlassDateReel.vue'
import '../../src/styles.css'

const controls = reactive({ mode: 'datetime', locale: 'en-US', hourCycle: 12, minuteStep: 5,
 min: '0001-01-01T00:00', max: '9999-12-31T23:59', modelValue: '2000-02-29T09:30' })
window.configureReel = async patch => {
 Object.assign(controls, patch)
 await nextTick()
}
createApp({
 render: () => h(GlassDateReel, {
  ...controls, intro: false, name: 'date',
  'onUpdate:modelValue': value => { controls.modelValue = value },
 }),
}).mount('#fixture')
