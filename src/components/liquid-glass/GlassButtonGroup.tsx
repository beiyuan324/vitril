import { cloneVNode, computed, defineComponent, inject, onBeforeUnmount, onMounted, onScopeDispose, onUnmounted, provide, shallowRef, useId, watch, type InjectionKey, type PropType, type Ref } from 'vue'
import { ToolbarButton, ToolbarRoot, ToolbarSeparator } from './reka-bridge.js'
import { GlassLayer, followGlass, type GlassMaterial } from './glass-layer'
import { GlassSwap } from './GlassSwap'
import GlassReveal from './GlassReveal.vue'
import { GlassPopupAnchor, GlassPopupContext } from './glass-popup'
import type { GlassTempo } from './engine'
type Size='sm'|'md'|'lg'
const bodies={sm:{pad:'p-0.5',stacked:'rounded-[16px]'},md:{pad:'p-1',stacked:'rounded-[20px]'},lg:{pad:'p-1',stacked:'rounded-[24px]'}}
const items={sm:'h-7 min-w-7 gap-1.5 px-3 text-[13px] [&_svg]:size-3.5',md:'h-8 min-w-8 gap-2 px-3.5 text-sm [&_svg]:size-4',lg:'h-10 min-w-10 gap-2 px-4.5 text-[15px] [&_svg]:size-[18px]'}
const rules={sm:'h-3.5',md:'h-4',lg:'h-5'}
const pads={sm:12,md:14,lg:18}
const gaps={sm:6,md:8,lg:8}
const STACKED={shadowOffset:.35,shadowSoftness:.35}
// Shift+Tab takes the wrapper out of the tab order. If the current item
// leaves, pass its roving id to the first surviving item in DOM order.
// Don't control the whole toolbar on every key: only that item needs to render.
function toolbarEntry(){
 const live=new Map<string,Ref<string>>()
 let pending:{root:HTMLElement;id:string}|undefined
 onUnmounted(()=>{pending=undefined})
 function recover(){
  if(!pending)return
  const {root,id}=pending
  for(const item of root.querySelectorAll<HTMLElement>('[data-glass-toolbar-stop]:not(:disabled)')){
   const stop=live.get(item.dataset.glassToolbarStop??'')
   if(!stop||item.closest('[role="toolbar"]')!==root)continue
   if(item.closest('[hidden],[inert]')||item.style.display==='none')continue
   stop.value=id
   pending=undefined
   break
  }
 }
 return ()=>{
  const key=useId(),id=shallowRef(key),button=shallowRef<{$el:HTMLElement}>()
  live.set(key,id)
  onBeforeUnmount(()=>{
   live.delete(key)
   const item=button.value?.$el
   if(item?.tabIndex!==0)return
   const root=item.closest<HTMLElement>('[role="toolbar"]')
   if(root)pending={root,id:id.value}
   item.tabIndex=-1 // may remain in the DOM for a leave transition
  })
  onUnmounted(recover)
  onMounted(recover) // including a previously empty toolbar
  return {key,id,button}
 }
}
const Context:InjectionKey<{size:Ref<Size>;vertical:Ref<boolean>;disabled:Ref<boolean>;entry:ReturnType<typeof toolbarEntry>}>=Symbol('Glass toolbar')
// Reka's entry lookup uses the element id, which need not be the roving
// item's internal id (especially for menu triggers and slotted links).
function restoreEntry(event:Event){
 if(event.defaultPrevented || !(event.target instanceof HTMLElement))return
 const stop=event.target.querySelector<HTMLElement>('[data-reka-collection-item][tabindex="0"]')
 if(!stop || stop.closest('[role="toolbar"]')!==event.target)return
 stop.focus()
 if(stop.ownerDocument.activeElement===stop)event.preventDefault()
}
function block(e:Event){
 e.preventDefault()
 e.stopImmediatePropagation()
}
function blockActivation(e:KeyboardEvent){
 if(e.key==='Enter'||e.key===' ')block(e)
}
export const GlassButtonGroup=defineComponent({
 name:'GlassButtonGroup',inheritAttrs:false,
 props:{orientation:{type:String as PropType<'horizontal'|'vertical'>,default:'horizontal'},size:{type:String as PropType<Size>,default:'md'},
   material:{type:String as PropType<GlassMaterial>,default:'tinted'},tint:Number,disabled:Boolean,loop:{type:Boolean,default:true},tempo:String as PropType<GlassTempo>},
 setup(props,{slots,attrs}){
  const parent=inject(Context,null),popup=inject(GlassPopupContext,null)
  const size=computed(()=>props.size),vertical=computed(()=>props.orientation==='vertical'),disabled=computed(()=>props.disabled || parent?.disabled.value===true)
  const entry=parent?.entry??toolbarEntry()
  provide(Context,{size,vertical,disabled,entry})
  return ()=>{
   const nodes=slots.default?.()??[]
   const nested=nodes.some(node=>node.type===GlassButtonGroup)
   const Frame=parent?'div':ToolbarRoot
   const own=String(attrs.class??'')
   const classes=['inline-flex shrink-0',vertical.value?'flex-col items-stretch':'items-center',
     nested?'gap-2':bodies[size.value].pad,nested||/(^|\s)!?rounded-/.test(own)?'':vertical.value?bodies[size.value].stacked:'rounded-full',
     !nested&&'font-semibold whitespace-nowrap select-none',
     !nested&&props.material==='tinted'&&!/(^|\s)!?bg-/.test(own)&&'bg-white text-neutral-900',
     !nested&&props.material==='clear'&&'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white',attrs.class]
   return <Frame {...attrs} {...(parent ? {role:'group'} : {orientation:props.orientation,loop:props.loop,onEntryFocus:restoreEntry})} data-glass-host={nested?undefined:''}
      data-glass-tempo={props.tempo} data-glass-fill={popup&&props.material==='tinted'?'':undefined} class={classes}>
     {!nested&&(popup?<GlassPopupAnchor popup={popup}/>:<GlassLayer material={props.material} tint={props.tint} optics={vertical.value?STACKED:undefined}/>)}
     {nodes}
   </Frame>
  }
 },
})
export const GlassButtonGroupItem=defineComponent({
 name:'GlassButtonGroupItem',inheritAttrs:false,
 props:{asChild:Boolean,reveal:String,disabled:Boolean,type:{type:String as PropType<'button'|'submit'|'reset'>,default:'button'}},
 setup(props,{slots,attrs}){
  const group=inject(Context,null),open=shallowRef(false)
  const stop=group?.entry()
  let closing:ReturnType<typeof setTimeout> | undefined
  let hovered=false
  onScopeDispose(()=>clearTimeout(closing))
  watch(()=>!!props.reveal&&!props.asChild,reading=>{
   if(!reading){clearTimeout(closing);hovered=false;open.value=false}
  })
  function turn(e:Event,next:boolean,delay=0){
   if(!(e.currentTarget instanceof HTMLElement))return
   const el=e.currentTarget
   clearTimeout(closing)
   if('pointerType' in e && e.pointerType!=='touch')hovered=next
   const go=()=>{
    if(!el.isConnected)return
    const shown=next||hovered||el.matches(':focus-visible')
    if(open.value===shown)return
    open.value=shown
    followGlass(el.closest('[role="toolbar"]')??el)
   }
   if(delay)closing=setTimeout(go,delay);else go()
  }
  return ()=>{
   const Frame=group?ToolbarButton:'button',size=group?.size.value??'md',reading=!!props.reveal&&!props.asChild
   const css=['inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:shrink-0',
     // Shadows disappear in forced colors. Keep the system ring inside the
     // focused item so it cannot obscure the separator or its neighbor.
     'forced-colors:focus-visible:[outline:2px_solid_Highlight] forced-colors:focus-visible:-outline-offset-2! forced-colors:aria-disabled:opacity-100 forced-colors:aria-disabled:text-[GrayText] forced-colors:disabled:opacity-100 forced-colors:disabled:text-[GrayText]',
     items[size],reading&&'transition-[padding] duration-[320ms] ease-[cubic-bezier(0.4,0,0.6,1)] motion-reduce:transition-none',attrs.class]
   // A disabled toolbar action must remain discoverable with the arrows,
   // but neither its own handler nor a delegated link/menu may activate.
   const locked=props.disabled||group?.disabled.value
   const controls={...attrs,
    ...(stop?{ref:stop.button,tabStopId:stop.id.value,'data-glass-toolbar-stop':stop.key}:{}),
    class:css,style:[attrs.style,reading?{'--glass-gap':gaps[size]+'px',paddingInline:`calc(${pads[size]}px * max(var(--glass-open,0), ${open.value?1:0}))`}:null],
    'aria-label':typeof attrs['aria-label']==='string'?attrs['aria-label']:props.reveal,disabled:group?false:props.disabled,
    ...(locked&&(group||props.asChild)?{
     'aria-disabled':true,onClickCapture:block,onAuxclickCapture:block,onKeydownCapture:blockActivation,
     // Don't forward an anchor's menu-opening ArrowDown. The toolbar still
     // handles it as ordinary navigation when oriented vertically.
     ...(attrs['aria-haspopup']==='menu'?{onKeydown:undefined}:{}),
    }:{})}
   if(props.asChild){
    const node=slots.default?.()[0]
    if(!node)return null
    return group?<ToolbarButton {...controls} asChild>{node}</ToolbarButton>:cloneVNode(node,controls)
   }
   const fingers=reading?{onPointerenter:(e:PointerEvent)=>turn(e,true),onPointerleave:(e:PointerEvent)=>turn(e,false,e.pointerType==='touch'?1200:0),
    onFocus:(e:FocusEvent)=>{if((e.currentTarget as Element)?.matches(':focus-visible'))turn(e,true)},onBlur:(e:FocusEvent)=>turn(e,false)}:{}
   return <Frame {...controls} {...fingers} type={props.type}>{reading?
    <GlassReveal word={props.reveal ?? ''} shown={open.value} keep v-slots={slots}/>
     : <GlassSwap v-slots={slots}/>}</Frame>
  }
 },
})
export const GlassButtonGroupSeparator=defineComponent({
 name:'GlassButtonGroupSeparator',
 setup(){const group=inject(Context,null);return ()=>{
  const v=group?.vertical.value??false
  const css=['shrink-0 bg-current opacity-20 forced-colors:opacity-100 forced-colors:border-[CanvasText]',v?'mx-2.5 my-0.5 h-px forced-colors:border-t':'mx-0.5 w-px forced-colors:border-s '+rules[group?.size.value??'md']]
  return group?<ToolbarSeparator class={css}/>:<span role="separator" aria-orientation={v?'horizontal':'vertical'} class={css}/>
 }}
})
export const GlassButtonGroupText=defineComponent({
 name:'GlassButtonGroupText',
 setup(_,{slots}){const group=inject(Context,null);return ()=> <span class={['inline-flex shrink-0 items-center justify-center font-medium opacity-70',items[group?.size.value??'md']]}>{slots.default?.()}</span>}
})
