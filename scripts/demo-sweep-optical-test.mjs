// Deliberately separate from the default CSS page and its no-WebGL fallback.
// This optional check requires WebGL2 and the browser view-transition API.
import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/demo-sweep-optical.mjs',async page=>{
 page.setDefaultTimeout(25000)
 assert.equal(await page.locator('html').getAttribute('data-glass-profile'),'optical')
 const button=page.getByRole('button',{name:'触发全页波纹',exact:true})
 await button.evaluate(el=>{
  el.scrollIntoView({block:'center',behavior:'instant'})
  el.focus()
  const state={started:0,completed:0,sweep:false}
  const original=window.setTimeout
  window.setTimeout=function(fn,ms,...args){
   if(ms!==450)return original.call(this,fn,ms,...args)
   state.started++
   return original.call(this,function(...a){state.completed++;return fn.apply(this,a)},ms,...args)
  }
  const observer=new MutationObserver(()=>{
   if(document.documentElement.hasAttribute('data-sweep'))state.sweep=true
  })
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-sweep']})
  window.opticalSweep=state
 })
 await page.keyboard.press('Enter')
 const changed=page.locator('main>header .aurora-alt')
 await changed.waitFor({state:'attached'})
 await button.evaluate(el=>{window.sweepTrigger=el})
 await page.waitForFunction(()=>!window.sweepTrigger.inert&&!document.documentElement.hasAttribute('data-sweep')&&window.opticalSweep.completed===1)
 const result=await page.evaluate(()=>window.opticalSweep)
 console.log(JSON.stringify(result))
 assert.deepEqual(result,{started:1,completed:1,sweep:true})
 await page.emulateMedia({reducedMotion:'reduce'})
 await button.press('Enter')
 await changed.waitFor({state:'detached'})
 assert.equal(await page.evaluate(()=>window.opticalSweep.started),2)
 await page.evaluate(()=>window.unmountDemo())
},{viewport:{width:393,height:720},reducedMotion:'no-preference'})
console.log('PASS: opt-in Demo kept optical work, view transition and reduced-motion fallback')
