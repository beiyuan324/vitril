import { shallowRef } from 'vue'
export type ToastData={title:string;description?:string;type?:'default'|'success'|'error'|'loading';duration?:number;action?:{label:string;run:()=>void}}
export type ToastItem=ToastData&{id:number}
export function createToaster(){
 const items=shallowRef<ToastItem[]>([])
 const running=new Map<number,{id:ReturnType<typeof setTimeout>;until:number}>()
 const left=new Map<number,number>()
 let unique=0, paused=false
 function cancel(id:number){const timer=running.get(id);if(timer)clearTimeout(timer.id);running.delete(id)}
 function dismiss(id:number){cancel(id);left.delete(id);items.value=items.value.filter(x=>x.id!==id)}
 function schedule(id:number,ms:number){
  cancel(id);left.set(id,ms)
  if(paused||ms<=0)return
  running.set(id,{id:setTimeout(()=>dismiss(id),ms),until:Date.now()+ms})
 }
 function add(data:ToastData|string){
  const state=typeof data==='string'?{title:data}:data, id=++unique
  items.value=[{id,...state},...items.value]
  schedule(id,state.duration??(state.type==='loading'?0:4200))
  return id
 }
 function update(id:number, patch:Partial<ToastData>){
  items.value=items.value.map(x=>x.id===id?{...x,...patch}:x)
  if(patch.duration!==undefined||patch.type!==undefined)schedule(id,patch.duration??(patch.type==='loading'?0:4200))
 }
 function pause(){if(paused)return;paused=true;for(const [id,timer] of running){left.set(id,Math.max(1,timer.until-Date.now()));cancel(id)}}
 function resume(){if(!paused)return;paused=false;for(const [id,ms] of left)schedule(id,ms)}
 function clear(){for(const id of [...left.keys()])dismiss(id)}
 return {items,add,update,dismiss,pause,resume,clear}
}
export const toaster=createToaster()
export const toast=Object.assign(toaster.add,{
 success:(title:string,description?:string)=>toaster.add({title,description,type:'success'}),
 error:(title:string,description?:string)=>toaster.add({title,description,type:'error'}),
 dismiss:toaster.dismiss,clear:toaster.clear,
 promise<T>(work:Promise<T>,labels:{loading:string;success:string;error:string}){
  const id=toaster.add({title:labels.loading,type:'loading'})
  void work.then(()=>toaster.update(id,{title:labels.success,type:'success'}),()=>toaster.update(id,{title:labels.error,type:'error'}))
  return work
 }
})
