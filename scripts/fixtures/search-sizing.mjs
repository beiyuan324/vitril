import {createApp,h,shallowRef} from 'vue'
import GlassSearch from '../../src/components/liquid-glass/GlassSearch.vue'
import {setGlassRendering} from '../../src/components/liquid-glass/render-budget'
import '../../src/styles.css'

// Isolate input width, font metrics and the optional WebGL surface from
// the rest of the site. Only public props and the pre-mount profile are used.
const placeholder=shallowRef('Find')
const profile=shallowRef('performance')
const layers=[
 {value:'people',label:'People',items:[{value:'ada',label:'Ada Lovelace'},{value:'grace',label:'Grace'}]},
 {value:'places',label:'Places',items:[{value:'tokyo',label:'Tokyo'},{value:'taipei',label:'Taipei'},{value:'london',label:'London'}]},
 {value:'projects',label:'Projects',items:[{value:'long',label:'Project '+('a long title '.repeat(12))}]},
]
window.searchSizing={
 setText:text=>placeholder.value=text,
 optical(){setGlassRendering('optical');profile.value='optical'},
}
createApp({render:()=>h('main',{style:'width:100%;min-height:95vh;padding:16px;background:linear-gradient(30deg,#7b83c8,#95ffee)'},[
 h(GlassSearch,{key:profile.value,layers,label:'Find',layersAfter:60,placeholder:placeholder.value}),
])}).mount('#fixture')
