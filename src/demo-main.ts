import { createApp } from 'vue'
import Demo from './site/Demo.vue'
import './styles.css'
document.documentElement.lang='zh-Hans'
document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'
createApp(Demo).mount('#app')
