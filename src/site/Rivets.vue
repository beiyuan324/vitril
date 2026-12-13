<script setup lang="ts">
import type {CSSProperties} from 'vue'
const props=withDefaults(defineProps<{at?:('tl'|'tr'|'bl'|'br')[]}>(),{at:()=>['tl','tr']})
const corners:Record<'tl'|'tr'|'bl'|'br',CSSProperties>={
 tl:{left:'-.5px',top:'-.5px',translate:'-50% -50%'},
 tr:{right:'-.5px',top:'-.5px',translate:'50% -50%'},
 bl:{left:'-.5px',bottom:'-.5px',translate:'-50% 50%'},
 br:{right:'-.5px',bottom:'-.5px',translate:'50% 50%'},
}
</script>
<template><i v-for="corner in props.at" :key="corner" aria-hidden="true" class="rivet" :style="corners[corner]"/></template>
