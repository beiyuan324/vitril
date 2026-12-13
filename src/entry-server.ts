import { createSSRApp } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { makeRouter } from './router'
import App from './App.vue'
export async function render(path: string) {
 const router=makeRouter(createMemoryHistory())
 const app=createSSRApp(App).use(router)
 await router.push(path)
 await router.isReady()
 return await renderToString(app)
}
