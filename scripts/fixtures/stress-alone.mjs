import {createApp,h} from 'vue'
import DemoStress from '../../src/site/DemoStress.vue'
import '../../src/styles.css'

createApp({render:()=>h('main',[h(DemoStress,{motion:true})])}).mount('#fixture')
