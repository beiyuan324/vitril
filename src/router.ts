import { createRouter, createWebHistory, type RouterHistory } from 'vue-router'
import Home from './site/Home.vue'
export function makeRouter(history: RouterHistory = createWebHistory()) {
 return createRouter({
  history,
  routes: [
    ...(import.meta.env.DEV ? [{ path: '/:locale(tr)?/:lab(search-lab|mirror-lab|pull-lab|card-lab|dialog-lab|popover-lab|cohesion-lab|sweep-lab|tune|menu-lab|toast-lab|carousel-lab|select-lab|popup-lab|light-lab|wave-lab)', name: 'lab', component: () => import('./site/Lab.vue') }] : []),
    { path: '/:locale(tr)?/changelog', name: 'changelog', component: () => import('./site/ReleaseNotes.vue') },
    { path: '/:locale(tr)?/sponsors', name: 'sponsors', component: () => import('./site/Sponsors.vue') },
    { path: '/demo', name: 'demo', component: () => import('./site/Demo.vue') },
    { path: '/:locale(tr)?', name: 'home', component: Home },
    { path: '/:locale(tr)?/docs/:slug?', name: 'docs', component: () => import('./site/Docs.vue') },
    { path: '/:locale(tr)?/:pathMatch(.*)*', name: 'missing', component: () => import('./site/NotFound.vue') },
  ],
  scrollBehavior: (to, _from, saved) => saved ?? (to.hash ? {el: to.hash} : {top: 0}),
 })
}
