<script setup lang="ts">
import { exampleDialogFocus } from './exampleDialogFocus'
import { computed, ref } from 'vue'
import { Checkbox, GlassButton, GlassDialog } from '../components/liquid-glass'
const props=defineProps<{example:string}>()
const photos=['#0a84ff','#ff6b3d','#ffd60a','#30d158','#bf5af2','#ff375f','#64d2ff','#ff9f0a']
const copied=ref(false),open=ref(false),suppress=ref(false),skip=ref(false)
const result=ref<'empty'|'save'|'discard'|null>(null)
const frame=ref<HTMLElement>()
const trash=computed(()=>props.example==='glass-dialog-alert')
const trigger=computed(()=>trash.value?(result.value?'Put them back':'Empty Trash')
 :result.value==='save'?'Saved and closed':result.value==='discard'?'Closed without saving':'Close Draft')
const gridFade=(i:number)=>Math.min(1,Math.max(0,(1-Math.hypot((i%13-6)/6.5,(Math.floor(i/13)-3)/3.5))/.45))
const action='inline-flex h-12 cursor-pointer items-center justify-center rounded-full px-5 text-[15px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-blue-500'
const solid=action+' bg-neutral-900 text-white dark:bg-white dark:text-neutral-900'
function start(){
 if(result.value){result.value=null;return}
 if(trash.value&&skip.value){result.value='empty';return}
 open.value=true
}
function finish(value:'empty'|'save'|'discard',close:()=>void){
 if(value==='empty'&&suppress.value)skip.value=true
 result.value=value
 close()
}
function restore(event:Event){
 event.preventDefault()
 frame.value?.querySelector<HTMLElement>('[data-dialog-example-trigger]')?.focus({preventScroll:true})
}
</script>

<template>
 <div v-if="example==='glass-dialog-inline'" data-album-frame class="relative isolate flex h-[26rem] w-full max-w-xl items-end justify-center overflow-clip rounded-[28px] bg-white pb-8 text-neutral-900 dark:bg-neutral-900 dark:text-white">
  <div aria-hidden="true" class="absolute inset-0 -z-10 flex flex-col p-5">
   <div class="flex items-baseline justify-between px-1 pb-4">
    <span class="text-lg font-semibold tracking-tight">Lisbon, May</span><span class="text-sm opacity-60">8 photos</span>
   </div>
   <div class="grid flex-1 grid-cols-4 gap-3">
    <span v-for="color in photos" :key="color" class="rounded-2xl" :style="{background:color}" />
   </div>
  </div>
  <GlassDialog v-bind="exampleDialogFocus" :trigger="copied?'Link copied':'Share album'" trigger-size="lg" title="Share This Album"
   description="Anyone with the link can see all 8 photos. You can turn it off at any time." inline :modal="false" trap-focus>
   <template #trigger-icon><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m10 13 4-4m-6 7-1 1a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m2 0 1-1a3.5 3.5 0 1 1 5 5l-4 4a3.5 3.5 0 0 1-5 0" /></svg></template>
   <template #footer="{close}">
    <button type="button" :class="action+' bg-current/10'" @click="close">Not Now</button>
    <button type="button" :class="solid" @click="copied=true;close()">Copy Link</button>
   </template>
  </GlassDialog>
 </div>
 <div v-else ref="frame" class="relative isolate flex h-[22rem] w-full max-w-xl items-center justify-center">
  <div aria-hidden="true" class="pointer-events-none absolute top-1/2 left-1/2 -z-10 grid -translate-x-1/2 -translate-y-1/2 grid-cols-[repeat(13,40px)]">
   <span v-for="i in 91" :key="i" class="size-10 border-l border-t border-black/10 dark:border-white/10" :style="{opacity:gridFade(i-1)}" />
  </div>
  <GlassButton size="lg" data-dialog-example-trigger icon-position="start" :aria-haspopup="result?undefined:'dialog'" @click="start">
   <template #icon>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
     <path v-if="result" d="M3 12a9 9 0 1 1 2 6M3 12V6m0 6h6"/>
     <path v-else-if="trash" d="M4 7h16m-10-3h4m4 3-1 13H7L6 7m4 3v7m4-7v7"/>
     <path v-else d="m6 6 12 12M18 6 6 18"/>
    </svg>
   </template>
   {{trigger}}
  </GlassButton>
  <GlassDialog v-bind="exampleDialogFocus" v-model:open="open" trigger="" :show-trigger="false" alert :stack="!trash"
   :title="trash?'Empty the trash?':'Save the changes to “Spring launch”?'"
   :description="trash?'Three boards will be deleted for good. You can’t undo this.':'If you don’t, they will be lost.'"
   @close-auto-focus="restore">
   <template v-if="trash" #icon>
    <span aria-hidden="true" class="grid size-11 place-items-center rounded-xl bg-current/10">
     <svg class="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M4 7h16m-10-3h4m4 3-1 13H7L6 7m4 3v7m4-7v7"/></svg>
    </span>
   </template>
   <div v-if="trash" class="flex [&>div]:gap-2 [&_[role=checkbox]]:translate-y-0.5"><Checkbox v-model="suppress" label="Don’t ask again" size="sm" /></div>
   <template #close>Cancel</template>
   <template #footer="{close}">
    <button v-if="trash" type="button" :class="solid" @click="finish('empty',close)">Empty Trash</button>
    <template v-else>
     <button type="button" :class="solid" @click="finish('save',close)">Save</button>
     <button type="button" :class="action+' bg-current/10 text-red-700 dark:text-red-300'" @click="finish('discard',close)">Don’t Save</button>
    </template>
   </template>
  </GlassDialog>
 </div>
</template>
