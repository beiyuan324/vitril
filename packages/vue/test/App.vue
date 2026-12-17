<script setup lang="ts">
import { ref } from 'vue'
import {
  GlassButton, GlassPopover, RangeSlider, GlassInput, GlassSearch, GlassBadge,
  GlassDialog, GlassSelect, GlassLayer, GlassCard, GlassButtonGroup, GlassButtonGroupItem, GlassDropdownMenu,
} from 'vitril'

const level = ref(40)
const text = ref('Glass')
const choice = ref('a')
</script>
<template>
  <div id="unrelated" class="flex absolute h-10">Not a glass control</div>
  <GlassButton @click="level = 40" style="backdrop-filter:blur(7px)">Reset</GlassButton>
  <div id="raw-host" data-glass-host style="backdrop-filter:blur(7px)"><GlassLayer disabled />Raw Vitril host</div>
  <GlassCard :render-glass="false">
    <div id="legacy-host" data-glass-host style="backdrop-filter:blur(11px)">
      <div id="legacy-popup" data-glass-popup style="background:red">
        <span id="legacy-row" data-glass-item>Legacy choice</span>
      </div>
    </div>
  </GlassCard>
  <RangeSlider v-model="level" label="Volume" />
  <output>{{ level }}</output>
  <GlassPopover label="Details" over="none" :side-offset="8">
    <span>Volume: {{ level }}</span>
    <template #close>Close</template>
  </GlassPopover>
  <GlassInput v-model="text" aria-label="Title" />
  <GlassBadge text="Test" />
  <GlassButtonGroup>
    <GlassButtonGroupItem>Test item</GlassButtonGroupItem>
  </GlassButtonGroup>
  <GlassDropdownMenu label="More" :items="[{ id: 'mute', label: 'Mute', action: () => level = 0 }]" />
  <GlassDialog trigger="Dialog" title="Settings">
    <GlassSelect v-model="choice" label="App mode" :options="[{value:'a', label:'Auto'}, {value:'b', label:'Manual'}]" />
    <template #close>Done</template>
  </GlassDialog>
  <GlassSearch filter-only label="Locked filter" model-value="Kept" readonly />
</template>
