import type { DocPage } from './content'
const modules = import.meta.glob(['./data/*.json','!./data/catalog.json','!./data/navigation.json','!./data/releases.json','!./data/version.json','!./data/component-news.json'],{import:'default'})
export const hasDoc = (slug:string) => Object.hasOwn(modules,'./data/'+slug+'.json')
export async function loadDoc(slug:string):Promise<DocPage|undefined>{
 return await modules['./data/'+slug+'.json']?.() as DocPage|undefined
}
export function readInitialDoc(expected:string):DocPage|undefined{
 if(typeof document==='undefined')return
 const element=document.getElementById('initial-vue-doc')
 if(!element?.textContent)return
 try{
  const page=JSON.parse(element.textContent) as DocPage
  if(page.slug===expected)return page
 }catch{}
}
