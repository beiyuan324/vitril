<script setup lang="ts">
import { DialogRoot, DialogPortal, DialogContent, DialogTitle, DialogTrigger, DialogDescription,
  PopoverRoot, PopoverTrigger, PopoverContent, PopoverPortal, PopoverClose } from 'reka-ui'
import { GlassDialog, GlassPopover } from 'vitril'

defineProps<{ reverse: boolean }>()
</script>

<template>
  <GlassDialog v-if="reverse" trigger="Outer" title="Vitril">
    <button>Outside inner</button>
    <PopoverRoot>
      <PopoverTrigger>Inner</PopoverTrigger>
      <PopoverPortal>
        <PopoverContent :side-offset="8" style="position:relative;z-index:100">
          <PopoverClose>Close inner</PopoverClose>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </GlassDialog>
  <DialogRoot v-else>
    <DialogTrigger>Outer</DialogTrigger>
    <DialogPortal>
      <DialogContent style="position:fixed;inset:0;margin:auto;width:320px;height:220px">
        <DialogTitle>Reka</DialogTitle>
        <DialogDescription>Mixed component fixture</DialogDescription>
        <button>Outside inner</button>
        <GlassPopover label="Inner" over="none" :side-offset="8">
          <template #close>Close inner</template>
        </GlassPopover>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
