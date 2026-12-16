import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const scenarios=[{profile:'performance',motion:'no-preference'},{profile:'optical',motion:'no-preference'},
 {profile:'optical',motion:'reduce'},{profile:'optical',motion:'no-preference',blocked:true}]
for(const {profile,motion,blocked=false} of scenarios){
 await checkComponentPage('scripts/fixtures/engine-empty-wake.mjs',async page=>{
  await page.evaluate(([profile,blocked])=>engineWakeAudit.mount(profile,blocked),[profile,blocked])
  const button=name=>page.getByRole('button',{name,exact:true})
  const read=()=>page.evaluate(()=>engineWakeAudit.read())
  const host=page.locator('#island-card')
  const update=button('Update CSS control')
  const cssActions=async(width)=>{
   const before=await read()
   for(let i=0;i<4;i++){
    await update.press('Enter')
    await wait(45)
   }
   await page.setViewportSize({width,height:625})
   await wait(220)
   const after=await read()
   assert.equal(after.clicks-before.clicks,4)
   assert.equal(after.attempts,before.attempts,'A CSS control must not try to create WebGL')
   return after.frames-before.frames
  }
  assert.equal(await cssActions(710),0,'CSS input before opt-in needs no engine frame')
  const mount=async()=>{
   await button('Mount glass').click()
   await host.waitFor()
   if(profile==='optical'&&!blocked&&(await read()).contexts)await host.locator('canvas').waitFor({state:'visible'})
   await wait(500)
  }
  await mount()
  const acquired=await read()
  assert.equal(acquired.attempts,profile==='optical'?1:0)
  if(acquired.contexts)assert.equal(await host.locator('canvas').count(),1)
  else if(profile==='performance')assert.equal(await host.locator('canvas').count(),0)
  if(blocked)assert.equal(acquired.contexts,0)
  await button('Remove glass').click()
  await host.waitFor({state:'detached'})
  await wait(400)
  assert.equal(await cssActions(735),0,'An engine without a view must not run a frame on CSS key and resize events')
  if(acquired.contexts){
   const earlier=await read()
   await button('Follow controls').click()
   await page.waitForFunction(n=>engineWakeAudit.read().measures>n,earlier.measures)
   await wait(500)
   const still=await read()
   assert(still.frames>earlier.frames,'An active driver needs frames even without an optical view')
   await wait(220)
   assert.equal((await read()).frames,still.frames,'A completed driver must settle')
  }
  await mount()
  assert.equal((await read()).contexts,acquired.contexts,'Re-entry reuses the existing renderer or fallback')
  if(acquired.contexts)assert.equal(await host.locator('canvas').count(),1)
  await page.getByRole('link',{name:'Open details'}).press('Enter')
  await page.getByRole('heading',{name:'Details'}).waitFor()
  await host.waitFor({state:'detached'})
  await wait(400)
  assert.equal(await cssActions(760),0,'Route teardown must leave no engine frame on later CSS input')
 },{viewport:{width:705,height:620},reducedMotion:motion})
}
console.log('PASS: no idle optical frames on CSS input, fresh optical rendering on re-entry, driver-only motion, and no-WebGL fallback')
