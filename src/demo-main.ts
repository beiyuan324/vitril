import { createApp } from 'vue'
import Demo from './site/Demo.vue'
import { setGlassRendering } from './components/liquid-glass/render-budget'
import './styles.css'
setGlassRendering()
document.documentElement.lang='zh-Hans'
document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'
createApp(Demo).mount('#app')
