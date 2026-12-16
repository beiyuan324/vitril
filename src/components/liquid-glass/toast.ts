import { shallowRef } from 'vue'

export type ToastAction = {label:string;run?:()=>unknown;onAction?:()=>unknown}
export type ToastType = 'default'|'success'|'info'|'warning'|'error'|'loading'
export type ToastData = {title:string;description?:string;type?:ToastType;duration?:number;action?:ToastAction;data?:unknown;
 cancel?:{label:string;onCancel?:()=>unknown}}
export type ToastItem = ToastData & {id:number}
type Options = Omit<ToastData,'title'|'type'>
type Text = string | Omit<ToastData,'type'>
type PromiseText<T> = Text | ((value:T)=>Text)
type PromiseLabels<T> = {loading:Text;success:PromiseText<T>;error:PromiseText<unknown>}
const asData = (text:Text):Omit<ToastData,'type'> => typeof text==='string'?{title:text}:text
const note = (options?:string|Options):Options => typeof options==='string'?{description:options}:options??{}
const viewHolds=new WeakMap<object,()=>()=>void>()
// A rendered view holds only its own pause, independent of the public queue control.
export function holdToasterTimers(queue:ReturnType<typeof createToaster>){return viewHolds.get(queue)?.()}
export function createToaster(defaults:{duration?:number}={}){
 const items=shallowRef<ToastItem[]>([])
 const running=new Map<number,{id:ReturnType<typeof setTimeout>;until:number}>()
 // Only finite expiries need a clock. Permanent/loading entries remain in items.
 const left=new Map<number,number>()
 let unique=0, manualPause=false, holds=0, owner:Document|undefined
 const paused=()=>manualPause||holds>0
 const duration=(data:Partial<ToastData>)=>data.duration??(data.type==='loading'?0:defaults.duration??5000)
 function cancel(id:number){const timer=running.get(id);if(timer)clearTimeout(timer.id);running.delete(id)}
 function detach(){
  owner?.removeEventListener('visibilitychange',sync)
  owner=undefined
 }
 function forget(id:number){
  cancel(id)
  left.delete(id)
  if(!left.size)detach()
 }
 function dismiss(id?:number){
  if(id===undefined){
   if(!items.value.length)return
   for(const one of left.keys())forget(one)
   items.value=[]
   return
  }
  forget(id)
  items.value=items.value.filter(x=>x.id!==id)
 }
 function arm(id:number,ms:number){
  if(paused()||running.has(id))return
  if(!owner&&typeof document!=='undefined'){
   owner=document
   owner.addEventListener('visibilitychange',sync)
  }
  if(owner?.hidden)return
  running.set(id,{id:setTimeout(()=>dismiss(id),ms),until:Date.now()+ms})
 }
 function schedule(id:number,ms:number){
  if(ms<=0||!Number.isFinite(ms)){forget(id);return}
  cancel(id)
  left.set(id,ms)
  arm(id,ms)
 }
 function sync(){
  // Returning to a tab must not override a pointer, keyboard or explicit pause.
  const held=paused()
  if(held||owner?.hidden){
   const now=Date.now()
   for(const [id,timer] of running){left.set(id,Math.max(1,timer.until-now));cancel(id)}
   if(held)detach()
  }else for(const [id,ms] of left)arm(id,ms)
 }
 function add(data:ToastData|string,options?:Options){
  const state={...asData(data),...(typeof data==='string'?options:{}),...(typeof data==='object'?{type:data.type}:{})}, id=++unique
  // Publish only after arming: a synchronous subscriber can immediately dismiss.
  schedule(id,duration(state))
  items.value=[{id,...state},...items.value]
  return id
 }
 function update(id:number, patch:Partial<ToastData>){
  let next:ToastItem|undefined
  const updated=items.value.map(x=>x.id===id?(next={...x,...patch}):x)
  if(!next)return
  if(patch.duration!==undefined||patch.type!==undefined)schedule(id,duration(next))
  items.value=updated
 }
 function pause(){
  const wasPaused=paused()
  manualPause=true
  if(!wasPaused)sync()
 }
 function resume(){
  if(!manualPause)return
  manualPause=false
  if(!paused())sync()
 }
 function hold(){
  if(++holds===1&&!manualPause)sync()
  let released=false
  return ()=>{
   if(released)return
   released=true
   if(--holds===0&&!manualPause)sync()
  }
 }
 function clear(){dismiss()}
 const typed=(type:ToastType)=>(title:string,options?:string|Options)=>add({...note(options),title,type})
 function track<T>(work:Promise<T>|(()=>Promise<T>),labels:PromiseLabels<T>){
  const id=add({...asData(labels.loading),type:'loading'})
  const actual=typeof work==='function'?Promise.resolve().then(work):work
  void actual.then(value=>{update(id,{...asData(typeof labels.success==='function'?labels.success(value):labels.success),type:'success'})},
   error=>{update(id,{...asData(typeof labels.error==='function'?labels.error(error):labels.error),type:'error'})})
  return actual
 }
 const queue=Object.assign(add,{
  items,add,show:add,update,dismiss,pause,resume,clear,promise:track,
  success:typed('success'),info:typed('info'),warning:typed('warning'),error:typed('error'),loading:typed('loading'),
 })
 viewHolds.set(queue,hold)
 return queue
}
export const toaster=createToaster()
export const toast=toaster
