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
export function createToaster(defaults:{duration?:number}={}){
 const items=shallowRef<ToastItem[]>([])
 const running=new Map<number,{id:ReturnType<typeof setTimeout>;until:number}>()
 const left=new Map<number,number>()
 let unique=0, paused=false
 const duration=(data:Partial<ToastData>)=>data.duration??(data.type==='loading'?0:defaults.duration??5000)
 function cancel(id:number){const timer=running.get(id);if(timer)clearTimeout(timer.id);running.delete(id)}
 function dismiss(id?:number){
  if(id===undefined){for(const one of [...left.keys()])dismiss(one);return}
  cancel(id);left.delete(id);items.value=items.value.filter(x=>x.id!==id)
 }
 function schedule(id:number,ms:number){
  cancel(id);left.set(id,ms)
  if(paused||ms<=0)return
  running.set(id,{id:setTimeout(()=>dismiss(id),ms),until:Date.now()+ms})
 }
 function add(data:ToastData|string,options?:Options){
  const state={...asData(data),...(typeof data==='string'?options:{}),...(typeof data==='object'?{type:data.type}:{})}, id=++unique
  items.value=[{id,...state},...items.value]
  schedule(id,duration(state))
  return id
 }
 function update(id:number, patch:Partial<ToastData>){
  let next:ToastItem|undefined
  items.value=items.value.map(x=>x.id===id?(next={...x,...patch}):x)
  if(next&&(patch.duration!==undefined||patch.type!==undefined))schedule(id,duration(next))
 }
 function pause(){if(paused)return;paused=true;for(const [id,timer] of running){left.set(id,Math.max(1,timer.until-Date.now()));cancel(id)}}
 function resume(){if(!paused)return;paused=false;for(const [id,ms] of left)schedule(id,ms)}
 function clear(){dismiss()}
 const typed=(type:ToastType)=>(title:string,options?:string|Options)=>add({...note(options),title,type})
 function track<T>(work:Promise<T>|(()=>Promise<T>),labels:PromiseLabels<T>){
  const id=add({...asData(labels.loading),type:'loading'})
  const actual=typeof work==='function'?Promise.resolve().then(work):work
  void actual.then(value=>{update(id,{...asData(typeof labels.success==='function'?labels.success(value):labels.success),type:'success'})},
   error=>{update(id,{...asData(typeof labels.error==='function'?labels.error(error):labels.error),type:'error'})})
  return actual
 }
 return Object.assign(add,{
  items,add,show:add,update,dismiss,pause,resume,clear,promise:track,
  success:typed('success'),info:typed('info'),warning:typed('warning'),error:typed('error'),loading:typed('loading'),
 })
}
export const toaster=createToaster()
export const toast=toaster
