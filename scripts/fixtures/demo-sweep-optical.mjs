import {createApp} from 'vue'
import Demo from '../../src/site/Demo.vue'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

// The actual optional profile must be selected before mounting. Do not
// change the default performance-mode entry just to exercise this branch.
document.body.insertAdjacentHTML('beforeend','<div id="liquid-glass-overlays"></div>')
document.documentElement.dataset.theme='light'
setGlassRendering('optical')
const app=createApp(Demo)
app.mount('#fixture')
window.unmountDemo=()=>app.unmount()
