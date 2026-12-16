import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

const frame=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const motionFailures=[]

for(const touch of [false,true]){
 const input=touch?'touch':'mouse'
 await checkComponentPage('scripts/fixtures/tabs-optical-motion.mjs',async page=>{
  const hit=async(id,value)=>{
   const el=page.locator(`#${id} [data-value="${value}"]`)
   if(touch)await el.tap()
   else await el.click()
  }
  const settled=async(id,value)=>{
   const state=await page.locator('#'+id).evaluate(group=>{
    const selected=group.querySelector('[aria-checked=true],[aria-selected=true]')
    return {
     value:selected?.dataset.value,
     highlight:Number(getComputedStyle(selected.querySelector('[data-glass-highlight]')).opacity),
     moving:group.hasAttribute('data-glass-moving'),
    }
   })
   assert.deepEqual(state,{value,highlight:1,moving:false},input+' '+id+' settled highlight')
  }
  const motion=async(id,value,label)=>{
   const before=await page.evaluate(()=>window.fixture.draws)
   await hit(id,value)
   const sample=await page.waitForFunction(({id,before})=>{
    const group=document.getElementById(id)
    const selected=group.querySelector('[aria-checked=true],[aria-selected=true]')
    if(!group.hasAttribute('data-glass-moving')||!selected||window.fixture.draws<=before)return
    const marker=selected.querySelector('[data-glass-highlight]')
    if(!marker||getComputedStyle(marker).opacity!=='0')return
    const canvas=group.querySelector('canvas')
    const {width,height}=canvas.getBoundingClientRect()
    const ctx=canvas.getContext('2d')
    const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data
    let painted=false
    for(let i=3;i<rgba.length;i+=4)if(rgba[i]>128){painted=true;break}
    // Return the frame, including a zero-sized box, rather than waiting for a good one.
    return {value:selected.dataset.value,width,height,painted,draws:window.fixture.draws-before}
   },{id,before},{timeout:18000})
   const result=await sample.jsonValue()
   assert.equal(result.value,value)
   assert(result.painted,'WebGL output reached the tab canvas')
   if(result.width<2||result.height<2)motionFailures.push({input,id,label,...result})
   console.log(input,id,label,result)
   await page.waitForFunction(id=>!document.getElementById(id).hasAttribute('data-glass-moving'),id,{timeout:18000})
   await settled(id,value)
  }
  const withoutMotion=async(id,value,activate=()=>hit(id,value))=>{
   const before=await page.locator('#'+id).evaluate(group=>{
    window.glassMotionStarts=0
    window.glassMotionObserver=new MutationObserver(records=>{
     window.glassMotionStarts+=records.filter(record=>record.oldValue===null).length
    })
    window.glassMotionObserver.observe(group,{attributes:true,attributeOldValue:true,attributeFilter:['data-glass-moving']})
    return window.fixture.draws
   })
   try{
    await activate()
    // Allow any hold/grace timeout as well as the intervening frames to run.
    await new Promise(resolve=>setTimeout(resolve,200))
    await frame(page)
    await settled(id,value)
    const {starts,draws}=await page.evaluate(()=>({starts:window.glassMotionStarts,draws:window.fixture.draws}))
    assert.equal(starts,0,input+' '+id+' unexpectedly started optical motion')
    assert.equal(draws,before,input+' '+id+' unexpectedly drew')
   }finally{await page.evaluate(()=>window.glassMotionObserver.disconnect())}
  }
  await frame(page)
  assert.equal(await page.locator('#tabs canvas').count(),1)
  assert.equal(await page.locator('#tabs canvas').evaluate(canvas=>canvas.getBoundingClientRect().width),0,'the canvas starts collapsed')

  await motion('tabs','month','first switch')
  await withoutMotion('tabs','month',async()=>{await hit('tabs','month');await hit('tabs','month')})
  await motion('tabs','week','second switch')
  assert.deepEqual(await page.evaluate(()=>window.fixture.read()),{value:'week',events:['month','week']})

  if(!touch){
   await motion('direct-lens','month','public lens first switch')
   await motion('direct-lens','week','public lens second switch')
   await page.evaluate(()=>window.fixture.set({disabled:true}))
   await settled('direct-lens','week')
   assert.equal(await page.locator('#direct-lens canvas').evaluate(canvas=>canvas.getBoundingClientRect().width),0,'disabled lens relinquishes its box')
   await withoutMotion('direct-lens','month')
   await page.evaluate(()=>window.fixture.set({disabled:false}))
   await frame(page)
   await motion('direct-lens','week','public lens reattached')
  }

  await page.emulateMedia({reducedMotion:'reduce'})
  await withoutMotion('tabs','month')
  await page.evaluate(()=>window.fixture.set({profile:'performance'}))
  assert.equal(await page.locator('#tabs canvas').count(),0)
  await withoutMotion('tabs','week')
  await withoutMotion('tabs','month')
 },{viewport:touch?{width:393,height:760}:{width:900,height:600},hasTouch:touch,reducedMotion:'no-preference'})
}
assert.deepEqual(motionFailures,[],'A painted lens needs a nonzero visible box while the flat highlight is hidden')
console.log('PASS: repeated mouse/touch optical tab switches, direct GlassLens lifecycle, and motion/performance fallbacks')
