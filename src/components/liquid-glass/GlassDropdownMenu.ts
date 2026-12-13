import { defineComponent, h } from 'vue'
import GlassMenu from './GlassMenu.vue'
export default defineComponent({
 name:'GlassDropdownMenu',inheritAttrs:false,
 setup(_, {attrs,slots}) {return () => h(GlassMenu,{opening:'stretch',...attrs} as InstanceType<typeof GlassMenu>['$props'],slots)},
})
