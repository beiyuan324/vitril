import { createSSRApp } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { renderToString } from 'vue/server-renderer'
import { makeRouter } from './router'
import App from './App.vue'
import {loadDoc} from './docs/load'
export async function render(path: string) {
 const router=makeRouter(createMemoryHistory())
 const app=createSSRApp(App).use(router)
 await router.push(path)
 await router.isReady()
 const ctx:{teleports?:Record<string,string>}={}
 const markup=await renderToString(app,ctx)
 const current=router.currentRoute.value
 const doc=current.name==='docs'?await loadDoc(String(current.params.slug||'introduction')):undefined
 return {markup,overlays:ctx.teleports?.['#liquid-glass-overlays']||'',teleports:ctx.teleports?.body||'',doc}
 
}
