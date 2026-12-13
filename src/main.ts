import { createApp, createSSRApp } from 'vue'
import { makeRouter } from './router'
import App from './App.vue'
import './styles.css'
const root = document.getElementById('app')!
const path = window.location.pathname.replace(/\/$/,'') || '/'
const hydrate = root.dataset.prerenderPath === path
const router=makeRouter()
const app=(hydrate?createSSRApp:createApp)(App).use(router)
void router.isReady().then(()=>app.mount(root))
