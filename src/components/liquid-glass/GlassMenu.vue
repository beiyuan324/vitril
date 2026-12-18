<script setup lang="ts">
import { computed, provide, type Component, type VNode } from 'vue'
import {
 DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuItemIndicator, DropdownMenuLabel,
 DropdownMenuPortal, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuRoot, DropdownMenuSeparator,
 DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from './reka-bridge.js'
import GlassCard from './GlassCard.vue'
import { GlassPopupAnchor, GlassPopupContext, GlassPopupSurface, GlassPopupText, SURFACE_CARD, popupPlacement, popupTint, useGlassPopup, usePopupPresence, type GlassPopupFrom } from './glass-popup'
import type { GlassTempo } from './engine'
import { usePopupItemFocus } from './popup-item-focus'
export type GlassMenuEntry =
 | {kind?:'item';id:string;label:string;shortcut?:string;disabled?:boolean;destructive?:boolean;action?:()=>void}
 | {kind:'separator';id:string}
 | {kind:'label';id:string;label:string}
 | {kind:'checkbox';id:string;label:string;checked:boolean;disabled?:boolean;change:(checked:boolean)=>void}
 | {kind:'radio';id:string;value:string;change:(value:string)=>void;items:{id:string;label:string;disabled?:boolean}[]}
 | {kind:'sub';id:string;label:string;items:{id:string;label:string;shortcut?:string;disabled?:boolean;destructive?:boolean;action?:()=>void}[]}
// Consumers render the trigger via :is. Keep Reka's internal component
// generics out of the public declaration, including under strict checking.
defineSlots<{
 anchor?: (props: { trigger: Component }) => VNode[]
 trigger?: () => VNode[]
}>()
const props = withDefaults(defineProps<{
 label:string;items:GlassMenuEntry[];opening?:'morph'|'grow'|'stretch';over?:'center'|'edge';from?:GlassPopupFrom;
 side?:'bottom'|'top'|'left'|'right';align?:'start'|'center'|'end';sideOffset?:number;tempo?:GlassTempo;modal?:boolean
}>(), {opening:'grow',from:'top',side:'bottom',modal:true})
const open=defineModel<boolean>('open',{default:false})
const listId = usePopupItemFocus(open, () => props.items)
const {present,state}=usePopupPresence(open)
const popup=useGlassPopup({opening:props.over?'morph':props.opening,from:props.from,tempo:() => props.tempo})
provide(GlassPopupContext,popup)
const overlap=computed(()=>props.over??(props.opening==='morph'?'center':undefined))
const offset=computed(()=>props.sideOffset??(overlap.value?0:props.opening==='stretch'?12:8))
const panel=computed(()=>({...state.value,...popupPlacement(overlap.value==='center' && props.sideOffset===undefined)}))
const row = 'relative flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 text-sm outline-none select-none data-[highlighted]:bg-black/8 dark:data-[highlighted]:bg-white/12 forced-colors:data-[highlighted]:[outline:2px_solid_Highlight] forced-colors:data-[highlighted]:-outline-offset-2 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-40'
const shortcut = 'text-xs opacity-65 forced-colors:opacity-55 [[data-disabled]_&]:opacity-55'
// Reka synthesizes a click for Enter/Space even after an ancestor's
// capture handler has claimed the key. Guard only this menu's own rows.
function ignoreClaimedActivation(event:KeyboardEvent){
 if(!event.defaultPrevented || (event.key!=='Enter' && event.key!==' '))return
 const item=event.target
 if(item instanceof HTMLElement && item.matches('[role=menuitem],[role=menuitemcheckbox],[role=menuitemradio]')
   && item.closest('[role=menu]')===event.currentTarget)event.stopPropagation()
}
const trigger = 'inline-flex h-12 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/60 px-5 text-[15px] font-medium whitespace-nowrap text-neutral-900 outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'
</script>
<template>
  <DropdownMenuRoot v-model:open="open" :modal="modal">
    <slot v-if="$slots.anchor" name="anchor" :trigger="DropdownMenuTrigger" />
    <DropdownMenuTrigger v-else data-glass-host :class="trigger">
      <GlassPopupAnchor :popup="popup" />
      <span class="inline-flex items-center gap-2"><slot name="trigger"><GlassPopupText v-if="overlap" :text="label" /><span v-else>{{label}}</span><span aria-hidden="true" class="opacity-60">⌄</span></slot></span>
    </DropdownMenuTrigger>
    <DropdownMenuPortal v-if="present" force-mount>
      <DropdownMenuContent force-mount v-bind="panel" @keydown.capture="ignoreClaimedActivation" data-glass-popup data-glass-skip :side="overlap==='center'?'bottom':side" :align="align ?? (opening==='grow' ? 'start' : 'center')"
        :side-offset="offset" :inert="!open"
        :class="['relative z-50 flex max-h-[calc(100dvh-16px)] min-w-[min(calc(var(--spacing)*52),calc(100vw-16px))] max-w-[calc(100vw-16px)] wrap-anywhere flex-col rounded-3xl p-1.5 text-neutral-900 outline-none data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900',
          sideOffset===undefined && overlap==='edge' && 'data-[side=bottom]:-translate-y-(--reka-dropdown-menu-trigger-height) data-[side=top]:translate-y-(--reka-dropdown-menu-trigger-height)']">
        <GlassPopupSurface :popup="popup" />
        <DropdownMenuGroup :id="listId" data-glass-list class="flex min-h-0 flex-col overflow-y-auto overscroll-contain">
          <template v-for="(item,i) in items" :key="item.id">
            <DropdownMenuSeparator v-if="item.kind==='separator'" class="mx-2 my-1 h-px bg-current/15" />
            <DropdownMenuLabel v-else-if="item.kind==='label'" class="px-3 pt-2 pb-1 text-xs font-semibold opacity-65">{{item.label}}</DropdownMenuLabel>
            <DropdownMenuCheckboxItem v-else-if="item.kind==='checkbox'" :model-value="item.checked" :disabled="item.disabled" data-glass-item :style="{'--glass-i':i}" :class="row" @update:model-value="item.change($event===true)" @select.prevent>
              <span>{{item.label}}</span><DropdownMenuItemIndicator>✓</DropdownMenuItemIndicator>
            </DropdownMenuCheckboxItem>
            <DropdownMenuRadioGroup v-else-if="item.kind==='radio'" :model-value="item.value" @update:model-value="typeof $event==='string' && item.change($event)">
              <DropdownMenuRadioItem v-for="option in item.items" :key="option.id" :value="option.id" :disabled="option.disabled" :class="row" data-glass-item><span>{{option.label}}</span><DropdownMenuItemIndicator>●</DropdownMenuItemIndicator></DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSub v-else-if="item.kind==='sub'">
              <DropdownMenuSubTrigger :class="row" data-glass-item><span>{{item.label}}</span><span aria-hidden="true">›</span></DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <DropdownMenuSubContent as-child @keydown.capture="ignoreClaimedActivation" :side-offset="14" :align-offset="-6" :collision-padding="8" sticky="always">
                  <GlassCard v-bind="SURFACE_CARD" :tint="popupTint()" data-glass-skip class="relative z-[60] flex max-h-[calc(100dvh-16px)] min-w-[min(calc(var(--spacing)*44),calc(100vw-16px))] max-w-[calc(100vw-16px)] flex-col wrap-anywhere rounded-3xl p-1.5 outline-none">
                    <DropdownMenuGroup class="min-h-0 overflow-y-auto overscroll-contain">
                      <DropdownMenuItem v-for="choice in item.items" :key="choice.id" :disabled="choice.disabled" :class="[row,choice.destructive&&'text-red-600 dark:text-red-400']" @select="choice.action?.()">
                        <span>{{choice.label}}</span><span v-if="choice.shortcut" :class="shortcut">{{choice.shortcut}}</span>
                      </DropdownMenuItem>
                    </DropdownMenuGroup>
                  </GlassCard>
                </DropdownMenuSubContent>
              </DropdownMenuPortal>
            </DropdownMenuSub>
            <DropdownMenuItem v-else :class="[row,item.destructive&&'text-red-600 dark:text-red-400']" :disabled="item.disabled" data-glass-item :style="{'--glass-i':i}" @select="item.action?.()">
              <span>{{item.label}}</span><span v-if="item.shortcut" :class="shortcut">{{item.shortcut}}</span>
            </DropdownMenuItem>
          </template>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
