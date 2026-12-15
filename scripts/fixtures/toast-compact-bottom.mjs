import {createApp,h} from 'vue'
import GlassToaster from '../../src/components/liquid-glass/GlassToaster.vue'
import {createToaster} from '../../src/components/liquid-glass/toast'
import '../../src/styles.css'

const toaster=createToaster({duration:Infinity})
createApp({render:()=>h(GlassToaster,{toaster,side:'bottom',align:'start',gather:false})}).mount('#fixture')
// Showing the count makes the description wrap on the compact card.
for(let i=0;i<6;i++)toaster.add({title:'Batch '+i,description:'This may take some time.'})
