import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

const failures=[]
await checkComponentPage('scripts/fixtures/tabs-overflow.mjs',async page=>{
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
 const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
 const status=()=>page.evaluate(()=>{
  const group=document.getElementById('tabs'),col=document.getElementById('column'),outer=document.getElementById('scroller')
  const focus=document.activeElement,button=focus.closest('button[role=radio]')
  const b=button?.getBoundingClientRect(),text=button?.lastElementChild.getBoundingClientRect()
  const c=col.getBoundingClientRect(),g=group.getBoundingClientRect()
  const bounds=[Math.max(0,c.left,g.left+group.clientLeft),Math.min(innerWidth,c.right,g.left+group.clientLeft+group.clientWidth)]
  const hit=(x,y)=>button?.contains(document.elementFromPoint(x,y))??false
  const style=button&&getComputedStyle(button)
  return {
   focus:button?.dataset.value,aria:button?.getAttribute('aria-checked'),focusVisible:focus.matches(':focus-visible'),
   box:b&&[b.left,b.right],label:text&&[text.left,text.right],bounds,
   local:group.scrollLeft,max:group.scrollWidth-group.clientWidth,outer:[scrollX,scrollY,outer.scrollLeft,outer.scrollTop,col.scrollLeft],
   hit:b&&hit((b.left+b.right)/2,(b.top+b.bottom)/2),
   stroke:style&&[style.outlineStyle,style.outlineWidth,style.outlineColor],
   ringRoom:b&&Math.min(b.left-bounds[0],bounds[1]-b.right,b.top-(g.top+group.clientTop),g.top+group.clientTop+group.clientHeight-b.bottom),
   validItem:!!b&&b.left>=bounds[0]-1&&b.right<=bounds[1]+1&&
    text.left>=bounds[0]-1&&text.right<=bounds[1]+1,
   state:window.fixture.read(),
  }
 })
 try{
  for(const [mode,width,count] of [['short',176,4],['latin',192,7],['rtl',192,7]]){
   await page.emulateMedia({forcedColors:mode==='short'?'none':'active',colorScheme:mode==='latin'?'dark':'light'})
   await page.evaluate(([mode,width])=>window.fixture.set({mode,width,value:'0'}),[mode,width])
   assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).fontSize),'32px')
   const radios=page.getByRole('radiogroup',{name:'Options'}).getByRole('radio')
   assert.equal(await radios.count(),count)
   assert(await radios.nth(1).isDisabled())
   assert.equal(await radios.nth(1).getAttribute('tabindex'),'-1')
   await page.getByRole('button',{name:'Before'}).press('Tab')
   await settle()
   const first=await status()
   assert.equal(first.focus,'0')
   const go=mode==='rtl'?'ArrowLeft':'ArrowRight',back=mode==='rtl'?'ArrowRight':'ArrowLeft'
   const steps=[[go,2],[go,3],['End',count-1],[go,0],[back,count-1],['Home',0]]
   for(const [key,expected] of steps){
    await page.keyboard.press(key)
    await settle()
    const step=await status(),v=String(expected)
    assert.deepEqual([step.focus,step.aria,step.focusVisible,step.state.value,step.state.form],[v,'true',true,v,[['view',v]]],mode+' '+key+' selection and focus')
    assert.deepEqual(step.outer,first.outer,mode+' '+key+' changed the outer page or ancestor offsets')
    if(!step.validItem||!step.hit||step.ringRoom<1.5||(mode!=='short'&&(step.stroke[0]!=='solid'||step.stroke[1]!=='2px'))){
     failures.push({mode,key,expected,box:step.box,label:step.label,bounds:step.bounds,hit:step.hit,max:step.max,ringRoom:step.ringRoom,stroke:step.stroke})
    }
   }
   assert(!((await status()).state.events.includes('1')))
   await page.keyboard.press('Tab')
   assert(await page.getByRole('button',{name:'After'}).evaluate(el=>el===document.activeElement))
   console.log(mode,{first,missed:failures.filter(x=>x.mode===mode).length})
  }
  const measure=()=>page.evaluate(()=>{
   const group=document.getElementById('tabs'),outer=document.getElementById('scroller'),column=document.getElementById('column')
   return {left:group.scrollLeft,max:group.scrollWidth-group.clientWidth,outer:[scrollX,scrollY,outer.scrollLeft,outer.scrollTop,column.scrollLeft],...window.fixture.read()}
  })
  const dimensions=async()=>await page.locator('#column').boundingBox()
  const nativeScroll=(left,top)=>page.locator('#tabs').evaluate((el,[left,top])=>{
   el.scrollLeft=left
   document.getElementById('scroller').scrollTop=top
  },[left,top])
  const hold=(ms)=>new Promise(resolve=>setTimeout(resolve,ms))
  const moveTouch=async(x1,x2,y)=>{
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x1,y,id:1}]})
   for(let n=1;n<=9;n++){
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x1+(x2-x1)*n/9,y,id:1}]})
    await hold(24)
   }
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
   await settle()
  }
  const prepareStrip=async mode=>{
   await page.evaluate(mode=>window.fixture.set({mode,width:192,value:'0'}),mode)
   const curr=await dimensions(),sx=curr.x+curr.width/2,sy=curr.y+15
   assert(await page.evaluate(([x,y])=>document.getElementById('tabs').contains(document.elementFromPoint(x,y)),[sx,sy]),mode+' native input must start over the strip')
   const before=await measure()
   assert.equal(before.left,0)
   return {curr,sx,sy,before}
  }
  // Probe both wheel axes before any touchscreen flings. Even after a trusted
  // touch scrollend, Chromium can route the next vertical wheel to the previous
  // horizontal scroller (also reproduced with two plain nested scrollboxes).
  for(const mode of ['latin','rtl']){
   const {sx,sy,before}=await prepareStrip(mode)
   await page.mouse.move(sx,sy)
   await page.mouse.wheel(mode==='rtl'?-94:94,0)
   await page.waitForFunction(()=>Math.abs(document.getElementById('tabs').scrollLeft)>35,{},{timeout:1000})
   const wheel=await measure()
   assert(Math.abs(wheel.left)>35)
   assert.deepEqual([wheel.outer,wheel.value,wheel.events],[before.outer,'0',[]],mode+' horizontal wheel stays local')
   await nativeScroll(0,before.outer[3])
   await page.mouse.move(sx,sy)
   await page.mouse.wheel(0,53)
   try{
    await page.waitForFunction(start=>document.getElementById('scroller').scrollTop>start,before.outer[3],{timeout:1500})
   }catch(error){
    console.error(mode+' vertical wheel failed',{before,wheel,after:await measure()})
    throw error
   }
   const verticalWheel=await measure()
   assert.deepEqual([verticalWheel.left,verticalWheel.value,verticalWheel.events],[0,'0',[]],'vertical wheel stays native to the outer column')
   console.log(mode+' wheel',{horizontal:wheel.left,outerTop:[before.outer[3],verticalWheel.outer[3]]})
  }
  for(const mode of ['latin','rtl']){
   const {curr,sy,before}=await prepareStrip(mode)
   const start=curr.x+curr.width*(mode==='rtl'?.14:.86),finish=curr.x+curr.width*(mode==='rtl'?.86:.14)
   await page.evaluate(()=>{
    const strip=document.getElementById('tabs')
    let released=false
    window.touchSettled=false
    strip.addEventListener('touchend',event=>{released=event.isTrusted},{passive:true,once:true})
    function onScrollEnd(event){
     if(!released||!event.isTrusted||event.target!==strip)return
     window.touchSettled=true
     strip.removeEventListener('scrollend',onScrollEnd)
    }
    strip.addEventListener('scrollend',onScrollEnd)
   })
   await moveTouch(start,finish,sy)
   await page.waitForFunction(()=>Math.abs(document.getElementById('tabs').scrollLeft)>35,{},{timeout:1000})
   const pan=await measure()
   assert(Math.abs(pan.left)>35)
   assert.deepEqual([pan.outer,pan.value,pan.events],[before.outer,'0',[]],mode+' native touch pan stays local')
   // Finish each real pan before changing direction or resizing the strip.
   await page.waitForFunction(()=>window.touchSettled)
   console.log(mode+' native touch pan',{left:pan.left})
  }

  await cdp.send('Page.setFontSizes',{fontSizes:{standard:16,fixed:13}})
  await page.setViewportSize({width:1280,height:700})
  await page.emulateMedia({forcedColors:'none',colorScheme:'light'})
  await page.evaluate(()=>window.fixture.set({mode:'short',width:264,value:'0'}))
  await settle()
  const fitting=await measure()
  assert.equal(fitting.max,0,'ordinary desktop strip does not acquire overflow')
  const radio=page.getByRole('radio')
  const first=await radio.nth(0).boundingBox(),third=await radio.nth(2).boundingBox()
  await moveTouch(first.x+first.width/2,third.x+third.width/2,first.y+first.height/2)
  const drag=await measure()
  if(drag.value!=='2'||JSON.stringify(drag.events)!=='["2"]'||drag.left!==0){
   failures.push({input:'fitting touch drag',fitting,drag})
  }
  console.log('desktop strip',{first,third,max:fitting.max,drag:drag.events})

  const layout=()=>page.locator('#tabs').evaluate(el=>({width:el.clientWidth,overflow:el.scrollWidth>el.clientWidth,touch:getComputedStyle(el).touchAction}))
  for(const mode of ['short','latin','short']){
   await page.evaluate(mode=>window.fixture.set({mode,width:264,fixed:true,value:'0'}),mode)
   await settle()
   const {width,overflow,touch}=await layout()
   assert.equal(width,264,'the consumer can fix the outer width')
   if(overflow!==(mode==='latin')||touch.includes('pan-x')!==overflow){
    failures.push({input:'labels update native pan without changing width',mode,width,overflow,touch})
   }
  }

  const resources=()=>page.evaluate(()=>window.fixture.resources())
  const withLocalScroll=await page.locator('#tabs').evaluate(el=>getComputedStyle(el).overflowX==='auto')
  if(withLocalScroll){
   assert.deepEqual(await resources(),{targets:1,observers:1})
   await page.evaluate(()=>window.fixture.set({extra:true}))
   assert.deepEqual(await resources(),{targets:2,observers:1},'two default horizontal tracks share one observer')
   await page.evaluate(()=>window.fixture.set({extra:false}))
   assert.deepEqual(await resources(),{targets:1,observers:1},'unmount releases the observed target')
  }
  await page.evaluate(()=>window.fixture.set({axis:'vertical',value:'0'}))
  assert.deepEqual(await resources(),{targets:0,observers:0},'vertical tracks retain no horizontal layout observer')
  await page.getByRole('button',{name:'Before'}).press('Tab')
  await page.keyboard.press('ArrowDown')
  await settle()
  const upright=await measure()
  assert.deepEqual([upright.value,upright.events,upright.form],['2',['2'],[['view','2']]],'vertical behavior is unchanged')
  await page.evaluate(()=>window.fixture.set({axis:'horizontal',profile:'optical',fixed:false,value:'0'}))
  const optical=page.getByRole('radiogroup',{name:'Options'})
  assert.equal(await optical.locator('canvas[aria-hidden=true]').count(),1)
  assert.equal(await optical.evaluate(el=>getComputedStyle(el).overflowX),'visible')
  await page.getByRole('button',{name:'Before'}).press('Tab')
  await page.keyboard.press('ArrowRight')
  await settle()
  assert.deepEqual((await measure()).events,['2'],'the unchanged fitting optical variant still skips disabled')
 }finally{await cdp.detach()}
},{hasTouch:true})
assert.deepEqual(failures,[],'Trusted keyboard input must reveal the selected segment without losing native scrolling')
console.log('PASS: 200% LTR/RTL tabs, forced-colors ring, disabled skip, local wheel/touch pan, and unchanged fitting/vertical gestures')
