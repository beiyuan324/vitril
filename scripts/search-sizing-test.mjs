import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/search-sizing.mjs',async page=>{
 page.setDefaultTimeout(13000)
 const host=page.locator('.liquid-search > [data-glass-host]')
 const input=page.getByRole('combobox',{name:'Find'})
 const list=page.locator('[role=listbox]')
 const drops=host.locator('[data-glass-drop]')
 const marquee=host.locator('[data-glass-marquee]')
 async function fit(n){
  await page.waitForFunction(n=>document.querySelectorAll('[data-glass-drop]').length===n,n)
  assert.equal(await drops.count(),n)
 }
 async function matchingText(){
  await page.waitForFunction(()=>{
   const mark=document.querySelector('[data-glass-marquee]')
   const sizer=mark?.previousElementSibling
   return sizer&&sizer.offsetWidth>sizer.parentElement.clientWidth&&
    mark.style.getPropertyValue('--glass-marquee-duration')===((sizer.offsetWidth+40)/44).toFixed(2)+'s'
  })
  return marquee.evaluate(el=>el.previousElementSibling.offsetWidth)
 }
 async function expanded(n){
  await page.waitForFunction(n=>{
   const body=document.querySelector('[role=listbox]')?.parentElement
   const host=body?.closest('[data-glass-host]')
   return host?.dataset.state==='open'&&body.querySelectorAll('[role=option]').length===n&&host.style.height===48+body.offsetHeight+'px'
  },n)
  return list.evaluate(el=>el.offsetHeight)
 }
 await fit(3)
 assert.equal(await marquee.count(),0)
 await page.evaluate(()=>window.searchSizing.setText('Look up contacts, addresses, recent projects and shared bookmarks'))
 const normal=await matchingText()
 await host.evaluate(el=>{el.style.font='26px monospace'})
 await page.waitForFunction(before=>document.querySelector('[data-glass-marquee]')?.previousElementSibling.offsetWidth>before,normal)
 assert.ok(await matchingText()>normal)
 await host.evaluate(el=>el.style.removeProperty('font'))
 await page.evaluate(()=>window.searchSizing.setText('Find'))
 await marquee.waitFor({state:'detached'})
 // With no placeholder, measuring the text room cannot reveal overflow.
 await input.evaluate(el=>{
  const room=el.parentElement
  const get=Object.getOwnPropertyDescriptor(Element.prototype,'clientWidth').get
  let reads=0
  Object.defineProperty(room,'clientWidth',{configurable:true,get(){reads++;return get.call(this)}})
  window.readsWithoutText=()=>{delete room.clientWidth;return reads}
  window.searchSizing.setText('')
 })
 await page.setViewportSize({width:300,height:852})
 await fit(2)
 assert.equal(await page.evaluate(()=>window.readsWithoutText()),0,'Measured overflow with no placeholder')
 await page.evaluate(()=>window.searchSizing.setText('Find'))
 await page.setViewportSize({width:393,height:852})
 await fit(3)
 // Keep the same component and results mounted throughout the width changes.
 await input.press('Space')
 const full=await expanded(6)
 for(const [width,n] of [[250,0],[300,2],[393,3]]){
  await page.setViewportSize({width,height:852})
  await fit(n)
  await expanded(6)
  assert.equal(await input.inputValue(),' ')
 }
 await input.fill('Project')
 assert.ok(await expanded(1)<full)
 const label=page.getByRole('option').locator('.truncate').first()
 assert.ok(await label.evaluate(el=>el.scrollWidth>el.clientWidth),'The long result should exercise truncation')
 assert.ok(await list.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 await input.press('Escape')
 await list.waitFor({state:'detached'})
 await input.blur()
 // Pointer-only entry must still reveal clickable droplets in both profiles.
 for(const mode of ['performance','optical']){
  await page.mouse.move(0,0)
  if(mode==='optical'){
   await page.evaluate(()=>window.searchSizing.optical())
   await page.waitForFunction(()=>!!document.querySelector('[data-glass-ready] canvas')?.width)
  }
  await input.hover()
  const places=page.getByRole('button',{name:'Places',exact:true})
  await places.waitFor()
  if(mode==='optical')await page.waitForFunction(()=>Number(document.querySelector('[data-glass-drop][aria-label=Places]')?.style.getPropertyValue('--glass-drop-out'))>.94)
  await places.hover()
  assert.ok(await places.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return el.matches(':hover')&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  }))
  await places.click()
  await expanded(3)
  assert.deepEqual(await page.getByRole('option').allTextContents(),['Tokyo','Taipei','London'])
  await input.press('Backspace')
  await list.waitFor({state:'detached'})
  await input.blur()
  // Forced colors can repaint even a transparent native placeholder.
  // Keep it accessible without drawing a second copy underneath the mask.
  await page.evaluate(()=>window.searchSizing.setText('Search contacts, recent projects and shared bookmarks'))
  const longWidth=await matchingText()
  const hints=()=>input.evaluate(el=>{
   const s=getComputedStyle(el,'::placeholder')
   return [el.matches(':placeholder-shown')&&s.color!=='rgba(0, 0, 0, 0)'&&s.color!=='transparent'&&s.opacity!=='0',
    el.nextElementSibling.checkVisibility({visibilityProperty:true})]
  })
  assert.deepEqual(await hints(),[false,true],mode+' custom placeholder')
  await page.emulateMedia({forcedColors:'active'})
  assert.deepEqual(await hints(),[true,false],mode+' duplicate or missing native placeholder')
  await input.fill('Ada')
  assert.deepEqual(await hints(),[false,false],mode+' occupied field')
  await input.press('Escape')
  await list.waitFor({state:'detached'})
  assert.deepEqual(await hints(),[true,false],mode+' cleared field')
  await page.emulateMedia({forcedColors:'none'})
  assert.equal(await matchingText(),longWidth)
  assert.deepEqual(await hints(),[false,true],mode+' restored custom placeholder')
  await page.evaluate(()=>window.searchSizing.setText('Find'))
  await input.blur()
  // The host/spring budget is 48 CSS px, including at a larger browser
  // default font. Fixed advances cannot accommodate 96px rem-based buttons.
  await page.mouse.move(0,0)
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
  await page.setViewportSize({width:320,height:852})
  await input.focus()
  await drops.nth(2).and(page.locator('[data-apart]')).waitFor()
  assert.deepEqual(await drops.evaluateAll(items=>items.map(el=>[el.offsetWidth,el.offsetHeight])),[[48,48],[48,48],[48,48]],mode+' overlapping layers')
  assert(await input.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return el.offsetHeight===48&&[.25,.5,.75].every(y=>document.elementFromPoint(r.left+8,r.top+r.height*y)===el)
  }),mode+' clipped input')
  await input.fill(' ')
  await page.setViewportSize({width:260,height:852})
  await expanded(6)
  const resultsFit=()=>list.evaluate(el=>{
   const title=el.querySelector('[role=option] .truncate'),layer=title.parentElement.nextElementSibling
   const box=el.closest('[data-glass-host]').getBoundingClientRect()
   return el.getBoundingClientRect().bottom<=box.bottom+1&&title.clientWidth>=title.scrollWidth-1&&parseFloat(getComputedStyle(layer).fontSize)>=24
  })
  assert(await resultsFit(),mode+' clipped options or shrunken category')
  await input.press('Escape')
  await list.waitFor({state:'detached'})
  await input.blur()
  // A software renderer may produce only a couple frames per second. Pace
  // the optical open and close at a deterministic rate. The exact-height,
  // fit and teardown checks still use the original timeout.
  if(mode==='optical'){
   await page.setViewportSize({width:320,height:852})
   await input.focus()
   await drops.nth(2).and(page.locator('[data-apart]')).waitFor()
   await page.evaluate(()=>{
    const request=window.requestAnimationFrame, cancel=window.cancelAnimationFrame
    let sequence=0
    const pending=new Map()
    window.requestAnimationFrame=callback=>{
     const id=--sequence
     const frame={}
     frame.timer=setTimeout(()=>{
      frame.raf=request.call(window,now=>{pending.delete(id);callback(now)})
     },460)
     pending.set(id,frame)
     return id
    }
    window.cancelAnimationFrame=id=>{
     if(id>=0){cancel.call(window,id);return}
     const frame=pending.get(id)
     if(!frame)return
     clearTimeout(frame.timer)
     if(frame.raf!==undefined)cancel.call(window,frame.raf)
     pending.delete(id)
    }
    window.restoreSearchFrames=()=>{
     // Let already pending frames drain at the original cadence.
     window.requestAnimationFrame=request
     const finish=()=>{
      if(pending.size){setTimeout(finish,20);return}
      window.cancelAnimationFrame=cancel
     }
     finish()
     delete window.restoreSearchFrames
    }
   })
   try {
    await input.fill(' ')
    await page.setViewportSize({width:260,height:852})
    await expanded(6)
    assert.equal(await input.inputValue(),' ')
    assert.equal(await page.getByRole('option').count(),6)
    assert.ok(await input.evaluate(el=>document.activeElement===el),'Optical expansion lost input focus')
    assert(await resultsFit(),'Sparse optical frames clipped options or shrank the category')
    await input.press('Escape')
    assert.equal(await input.getAttribute('aria-expanded'),'false')
    assert.equal(await page.getByRole('listbox').count(),0,'Closing results still exposed to accessibility')
    await list.waitFor({state:'detached'})
    assert.equal(await host.evaluate(el=>el.style.height),'48px')
    assert.ok(await input.evaluate(el=>document.activeElement===el),'Optical dismissal lost input focus')
   } finally {
    await page.evaluate(()=>window.restoreSearchFrames())
   }
   await input.blur()
   console.log('PASS: optical open and Escape settle under sparse frames without losing input focus')
  }
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:16,fixed:13}})
  await cdp.detach()
  await page.setViewportSize({width:393,height:852})
  console.log('PASS:',mode,'pointer hover, hit test, enlarged layout, layer selection and dismissal')
 }
 console.log('PASS: active widths, long placeholder and font changes, truncation and natural result heights')
},{reducedMotion:'no-preference'})
