import {copyFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'

// The distributed artifact must work after it leaves its build directory.
export async function standaloneFile(input){
 const dir=await mkdtemp(join(tmpdir(),'glass-cold-'))
 const file=join(dir,'demo.html')
 const dispose=()=>rm(dir,{recursive:true,force:true})
 try{
  await copyFile(input,file)
  return {file,url:pathToFileURL(file).href,dispose}
 }catch(error){await dispose();throw error}
}

// Query actual rendered Latin glyphs rather than the declared CSS font stack.
// System fallback for glyphs outside these families (e.g. Chinese) is expected.
export async function demoFonts(page){
 await page.evaluate(()=>document.fonts.ready.then(()=>true))
 const cdp=await page.context().newCDPSession(page)
 try{
  await cdp.send('DOM.enable');await cdp.send('CSS.enable')
  const {root}=await cdp.send('DOM.getDocument')
  const fonts=[]
  for(const [selector,family] of [['main header p.font-mono','Geist Mono'],['main h4.font-display','Cal Sans'],['[data-scene-card] button','Geist']]){
   const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector})
   const metrics=await page.locator(selector).first().evaluate(el=>{
    const range=document.createRange()
    range.selectNodeContents(el)
    const {width,height}=range.getBoundingClientRect()
    return {text:el.textContent,width,height}
   })
   const run=await cdp.send('CSS.getPlatformFontsForNode',{nodeId})
   fonts.push({...metrics,family,used:run.fonts.map(f=>[f.familyName,f.isCustomFont,f.glyphCount])})
  }
  return fonts
 }finally{await cdp.detach()}
}
