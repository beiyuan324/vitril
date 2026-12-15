import { defineComponent, h } from 'vue'
import GlassMenu from './GlassMenu.vue'
// This wrapper forwards every GlassMenu prop, event and slot. Only the
// fallback opening differs; none of those attributes are consumed here.
export default defineComponent({
 name:'GlassDropdownMenu',inheritAttrs:false,
 setup(_, {attrs,slots}) {return () => h(GlassMenu,{opening:'stretch',...attrs} as InstanceType<typeof GlassMenu>['$props'],slots)},
}) as typeof GlassMenu
