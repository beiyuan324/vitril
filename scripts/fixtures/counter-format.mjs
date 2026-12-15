import {createApp, h, nextTick, reactive} from 'vue'
import {GlassCounter} from '../../src/components/liquid-glass/GlassCounter'
import '../../src/styles.css'

const props = reactive({value: 46, locales: 'en-US', format: {}})
window.setCounter = async data => { Object.assign(props, data); await nextTick() }
createApp({
 render: () => h('div', {id:'holder', style:'font:24px Arial,sans-serif;font-variant-numeric:tabular-nums'}, [
  h('div', [h(GlassCounter, {...props, id:'counter'})]),
  h('div', {'aria-hidden':'true'}, [
   h('span', {id:'native', style:'display:inline-block;white-space:pre'},
    new Intl.NumberFormat(props.locales, props.format).format(props.value)),
  ]),
 ]),
}).mount('#fixture')
