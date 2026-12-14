<script setup lang="ts">
import { shallowRef } from 'vue'
import GlassTabs from '../components/liquid-glass/GlassTabs.vue'

const selected=shallowRef('week')
const tabs=[{value:'day',label:'Day'},{value:'week',label:'Week'},{value:'month',label:'Month'}]
</script>

<template>
 <GlassTabs v-model="selected" :render-glass="false" aria-label="Scene range" :options="tabs" />
</template>
