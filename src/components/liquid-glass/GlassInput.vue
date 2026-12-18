<script setup lang="ts">
import { computed, inject, nextTick, onMounted, onScopeDispose, onUpdated, shallowRef, useAttrs, useId, watch } from 'vue'
import { GlassLayer, type GlassMaterial, type GlassOptics } from './glass-layer'
import { useFieldsetDisabled } from './controls/shared'
import { passwordInputOwner } from './password-input-owner'
defineOptions({inheritAttrs:false})
const attrs=useAttrs()
const model=defineModel<string>({default:''})
const passwordOwner=inject(passwordInputOwner,null)
// useAttrs is not a reactive dependency: read id during rendering.
const passwordField=()=>passwordOwner!==null && passwordOwner.value===attrs.id
const props=withDefaults(defineProps<{multiline?:boolean;size?:'sm'|'md'|'lg';clearable?:boolean;clearLabel?:string;shake?:boolean;material?:GlassMaterial;tint?:number;blur?:number;optics?:GlassOptics;disabled?:boolean;readOnly?:boolean;readonly?:boolean;invalid?:boolean;error?:string;hideAfter?:number;inputClass?:string}>(),
  {size:'md',clearable:true,clearLabel:'Clear',shake:true,material:'clear',tint:.74,blur:3.5,hideAfter:2000})
const host=shallowRef<HTMLDivElement>(), input=shallowRef<HTMLInputElement|HTMLTextAreaElement>(), errorShown=shallowRef(false)
defineExpose({input,focus:(options?:FocusOptions)=>input.value?.focus(options)})
const errorId=useId()
const nativeInvalid=shallowRef(false)
const isInvalid=computed(()=>props.invalid || nativeInvalid.value)
// The visual timeout is independent of the reason for a still-invalid field.
const describeError=computed(()=>Boolean(props.error && isInvalid.value))
function describedBy(){return [attrs['aria-describedby'],describeError.value && errorId].filter(Boolean).join(' ') || undefined}
const sizes={sm:{h:32,pad:12,txt:'text-[16px] sm:text-[13px]',ico:'[&_svg]:size-3.5'},md:{h:40,pad:16,txt:'text-[16px] sm:text-sm',ico:'[&_svg]:size-4'},lg:{h:48,pad:18,txt:'text-[16px]',ico:'[&_svg]:size-[18px]'}}
const styleSize=computed(()=>sizes[props.size])
const optics=computed<GlassOptics>(()=>({outlineColor:'#000000',outlineAlpha:.13,outlineWidth:.85,inner:.25,reflection:.25,caustic:.25,rim:.75,mirror:.25,saturation:2,shadow:1.74,shadowSoftness:4.17,shadowOffset:1.82,shadowFlush:true,...props.optics}))
const grouped=useFieldsetDisabled(input)
const locked=computed(()=>props.readOnly || props.readonly)
const out=computed(()=>props.clearable && !!model.value && !props.disabled && !locked.value && !grouped.value)
// A release can still synthesize a click after a quick disable/re-enable.
// Reject only that pointer sequence; keyboard and AT activation use detail 0.
let interrupted=false
watch(out,shown=>{if(!shown)interrupted=true})
function armClear(){interrupted=false}
function clear(event:MouseEvent){
  if(!out.value || interrupted && event.detail!==0)return
  model.value=''
  input.value?.focus()
}
let running:Animation | undefined, timer:ReturnType<typeof setTimeout> | undefined
let composing=false
function clearNativeFeedback(){
  nativeInvalid.value=false
  if(!props.invalid){clearTimeout(timer);running?.cancel();errorShown.value=false}
}
function syncNativeFeedback(){
  const field=input.value
  if(nativeInvalid.value && field && (!field.willValidate || (!composing && field.validity.valid)))
    clearNativeFeedback()
}
function onNativeInput(event:Event){
  // Vue's text model emits an ordinary input at composition end; do not
  // dismiss feedback based on the browser's provisional composition text.
  composing=(event as InputEvent).isComposing===true
  syncNativeFeedback()
}
function onNativeInvalid(){
  nativeInvalid.value=true
  showInvalid()
}
// Native reset dispatches before restoring values, without input/change.
// Capture the model before parent @reset handlers. Even a microtask can
// run before the default action on a keyboard or pointer reset.
let owner:HTMLFormElement|null|undefined, resetTask:ReturnType<typeof setTimeout>|undefined
let resets:{event:Event;before:string}[]|undefined
function reset(event:Event){
  const field=input.value
  if(event.defaultPrevented || !field || field.form!==event.target)return
  const change={event,before:model.value}
  if(resets){resets.push(change);return}
  resets=[change]
  resetTask=setTimeout(async()=>{
    // A second, cancelled reset must not discard a completed first one.
    const accepted=resets?.reverse().find(r=>!r.event.defaultPrevented && r.event.target===field.form)
    resets=undefined
    if(!accepted || field!==input.value)return
    clearNativeFeedback()
    const text=field.value
    if(model.value===accepted.before && text!==String(accepted.before??'')){
      model.value=text
      await nextTick()
    }
    // Honor controlled vetoes and transformations, never a stale update.
    if(field===input.value && field.form===accepted.event.target && field.value===text && text!==String(model.value??'') && field.type!=='file')
      field.value=model.value??''
  },0)
}
function bindForm(){
  const next=input.value?.form
  if(owner===next)return
  owner?.removeEventListener('reset',reset,true)
  owner=next
  owner?.addEventListener('reset',reset,true)
}
// This path has no bound value property or Vue v-model directive: SSR
// omits it entirely and hydration cannot clear earlier input or autofill.
let passwordComposition=false
let passwordEdit=0
function writePassword() {
  const field=input.value
  if(field && !passwordComposition && field.value!==(model.value ?? '')) field.value=model.value ?? ''
}
async function syncPassword(field:HTMLInputElement|HTMLTextAreaElement) {
  if(passwordComposition || field!==input.value || field.value===model.value) return
  const value=field.value
  const version=++passwordEdit
  model.value=value
  await nextTick()
  if(field===input.value && passwordEdit===version && field.value===value) writePassword()
}
function onPasswordInput(event:Event) {
  onNativeInput(event)
  if(!(event as InputEvent).isComposing && !passwordComposition)
    void syncPassword(event.currentTarget as HTMLInputElement)
}
function finishPasswordComposition(event:CompositionEvent) {
  passwordComposition=false
  composing=false
  syncNativeFeedback()
  void syncPassword(event.currentTarget as HTMLInputElement)
}
if(passwordOwner) watch(model,()=>{
  if(passwordField()) writePassword()
},{flush:'post'})
onMounted(()=>{
  bindForm()
  if(props.invalid && props.error)showInvalid()
  if(!passwordField() || !input.value)return
  // A browser may have autofilled it, or the user may have typed before
  // hydration. Prefer that live value to the app's initial model.
  if(input.value.value!=='')void syncPassword(input.value)
  else writePassword()
})
onUpdated(()=>{bindForm();syncNativeFeedback()})
watch(grouped,syncNativeFeedback,{flush:'post'})
onScopeDispose(()=>{
  owner?.removeEventListener('reset',reset,true)
  clearTimeout(resetTask)
  clearTimeout(timer)
  running?.cancel()
})
function showInvalid(){
  if(props.shake && !matchMedia('(prefers-reduced-motion: reduce)').matches && (!running || running.playState!=='running' || Number(running.currentTime)>60)){
    running?.cancel()
    running=(host.value?.closest<HTMLElement>('[data-slot="field"]') ?? host.value)?.animate(
      [0,-2,2,-2,2,0].map(x=>({ transform:`translateX(${x}px)`,easing:'cubic-bezier(.42,0,1,1)' })),{duration:200})
  }
  if(props.error){
    errorShown.value=true
    clearTimeout(timer)
    if(props.hideAfter) timer=setTimeout(()=>{errorShown.value=false},props.hideAfter)
  }
}
watch([()=>props.invalid,()=>props.error], ([invalid],_,cleanup)=>{if(invalid) showInvalid();else errorShown.value=false;cleanup(()=>{clearTimeout(timer);running?.cancel()})},{flush:'post'})
const fallback='border border-black/10 bg-white/70 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-neutral-900/70 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'
const ease='ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none'
function forwarded(){const {class:_,style:__, ...rest}=attrs;return rest}
function passwordAttrs() {
  // Do not serialize an explicit raw value attr/property on this private path.
  return Object.fromEntries(Object.entries(forwarded()).filter(([key])=>!/^[.^]?(default-?)?value$/i.test(key)))
}
</script>
<template>
  <div ref="host" data-glass-host :data-vitril-clearable="clearable ? '' : undefined"
    :style="[attrs.style as any,{height:multiline?'auto':styleSize.h+'px',paddingInline:styleSize.pad+'px',
      '--vitril-input-clear-size':clearable ? styleSize.h+'px' : undefined}]"
    :class="['glass-input-field group/glass relative inline-flex shrink-0 cursor-text items-center gap-2 has-[:is(input,textarea):disabled]:cursor-not-allowed has-[:is(input,textarea):disabled]:opacity-40',multiline?'rounded-2xl py-2.5':'rounded-full',styleSize.txt,styleSize.ico,
      !/(^|\s)!?(w-|max-w-full)/.test(String(attrs.class ?? '')) && 'w-72 max-w-full',material==='clear' && fallback,attrs.class]">
    <GlassLayer :material="material" :tint="tint" :blur="blur" :swell="false" :droplet="clearable ? (out ? 'apart' : 'merged') : 'none'" :optics="optics" />
    <span v-if="$slots.start" class="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none"><slot name="start" /></span>
    <textarea v-if="multiline" v-bind="forwarded()" ref="input" v-model="model" :aria-invalid="isInvalid || undefined" :aria-describedby="describedBy()" :disabled="disabled" :readonly="locked"
      :class="['min-w-0 flex-1 resize-y bg-transparent outline-none placeholder:text-current/65 disabled:cursor-not-allowed',inputClass]" @input="onNativeInput" @invalid="onNativeInvalid" />
    <input v-else-if="passwordField()" v-bind="passwordAttrs()" ref="input"
      :aria-invalid="isInvalid || undefined" :aria-describedby="describedBy()" :disabled="disabled" :readonly="locked"
      :class="['h-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-current/65 dark:placeholder:text-current/50 disabled:cursor-not-allowed',inputClass]"
      @input="onPasswordInput" @change="onPasswordInput" @invalid="onNativeInvalid"
      @compositionstart="passwordComposition=true" @compositionend="finishPasswordComposition" />
    <input v-else v-bind="forwarded()" ref="input" v-model="model" :aria-invalid="isInvalid || undefined" :aria-describedby="describedBy()" :disabled="disabled" :readonly="locked"
      :class="['h-full min-w-0 flex-1 bg-transparent font-medium outline-none placeholder:font-normal placeholder:text-current/65 dark:placeholder:text-current/50 disabled:cursor-not-allowed',inputClass]" @input="onNativeInput" @invalid="onNativeInvalid" />
    <span v-if="$slots.end" class="flex shrink-0 items-center whitespace-nowrap opacity-60 select-none"><slot name="end" /></span>
    <template v-if="clearable">
      <span aria-hidden="true" data-vitril-clear-space :class="['-ms-2 shrink-0 transition-[width] duration-300',ease]" :style="{width:out ? 'calc('+(styleSize.h*1.25-styleSize.pad/2)+'px + var(--vitril-input-clear-extra, 0px))' : '0px'}" />
      <button type="button" data-glass-drop :disabled="!out" :aria-label="clearLabel" :aria-hidden="!out || undefined" :tabindex="out ? 0 : -1" :style="{width:styleSize.h+'px',height:styleSize.h+'px'}"
        :class="['absolute top-1/2 -translate-y-1/2 grid cursor-pointer place-items-center rounded-full outline-none',material==='clear'?'-end-px':'end-0',!out&&'pointer-events-none']" @pointerdown="armClear" @click="clear">
        <span aria-hidden="true" :class="['grid place-items-center transition-[opacity,scale,filter]',ease,out?'scale-100 opacity-70 blur-none delay-150 duration-300':'scale-[.4] opacity-0 blur-[6px] duration-150 motion-reduce:scale-100 motion-reduce:blur-none']">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round"><path d="M7 7l10 10M17 7 7 17"/></svg>
        </span>
      </button>
    </template>
    <span v-if="error" :id="errorId" class="sr-only" role="status">{{describeError ? error : ''}}</span>
    <Transition name="glass-input-error"><span v-if="errorShown && error" aria-hidden="true" class="pointer-events-none absolute left-1/2 top-[calc(100%+8px)] w-max max-w-full -translate-x-1/2 whitespace-normal wrap-anywhere rounded-2xl bg-neutral-950 px-3 py-1.5 text-xs font-medium text-white">{{error}}</span></Transition>
  </div>
</template>
<style>
/* Extend only the native hit area on touch, not the button geometry that
   the optical droplet measures. Reserve the same extra width from the
   editor/adjacent slot, and keep the target within the row height. */
@media (pointer: coarse) {
  .glass-input-field[data-vitril-clearable] {
    --vitril-input-clear-extra: max(0px, 44px - var(--vitril-input-clear-size));
    min-height: 44px;
  }
  /* The space must be present as soon as the clear button is actionable.
     Keep the fine-pointer spacer transition and the droplet animation. */
  .glass-input-field[data-vitril-clearable] > [data-vitril-clear-space] {
    transition-property: none;
  }
  .glass-input-field[data-vitril-clearable] > [data-glass-drop]:not(:disabled)::after {
    content: "";
    position: absolute;
    inset-inline-end: 0;
    top: 50%;
    translate: 0 -50%;
    inline-size: max(100%, 44px);
    block-size: max(100%, 44px);
  }
}
/* Outline the shell only while the editable field owns focus. Tabbing to
   Clear moves the outline there instead of leaving two focus indicators. */
.glass-input-field:has(> :is(input,textarea):focus-visible),
.glass-input-field > [data-glass-drop]:focus-visible {
  outline: 2px solid var(--ring, #2788f5);
  outline-offset: 2px;
}
/* Hosts own the editor ring even when a consumer supplies an unlayered
   :focus-visible reset. Keep the native fallback if :has is unsupported. */
.glass-input-field:has(> :is(input,textarea):focus-visible) > :is(input,textarea):focus-visible {
  outline: none;
}
@media (forced-colors: active) {
  .glass-input-field:has(> :is(input,textarea):focus-visible),
  .glass-input-field > [data-glass-drop]:focus-visible {
    outline-color: Highlight;
  }
}
.glass-input-error-enter-active{transition:transform .4s cubic-bezier(.16,1.3,.3,1),filter .2s,opacity .2s}
.glass-input-error-leave-active{transition:transform .3s ease-out,filter .3s ease-out,opacity .3s ease-out}
.glass-input-error-enter-from{transform:translateY(20px) scale(.9);filter:blur(4px);opacity:0}
.glass-input-error-leave-to{transform:translateY(-20px) scale(1.4);filter:blur(12px);opacity:0}
@media(prefers-reduced-motion:reduce){.glass-input-error-enter-active,.glass-input-error-leave-active{transition:opacity .12s}.glass-input-error-enter-from,.glass-input-error-leave-to{transform:none;filter:none}}
</style>
