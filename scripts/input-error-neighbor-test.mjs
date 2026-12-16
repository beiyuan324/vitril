import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

const failures=[]
await checkComponentPage('scripts/fixtures/input-error-neighbor.mjs',async page=>{
 const target=page.getByRole('button',{name:'Send',exact:true})
 const label=target.locator('[data-submit-label]')
 const pill=page.locator('.glass-input-field > span.absolute[aria-hidden="true"]')
 const field=page.getByRole('textbox',{name:'Title',exact:true})
 const cdp=await page.context().newCDPSession(page)
 const observe=async()=>{
  const {root}=await cdp.send('DOM.getDocument')
  const {nodeId}=await cdp.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#title'})
  const {nodes:[node]}=await cdp.send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false})
  return {name:node.name.value,description:node.description.value,invalid:await field.getAttribute('aria-invalid'),
    live:await page.getByRole('status').allTextContents()}
 }
 const clear=()=>page.evaluate(()=>window.fixture.clear())
 const submissions=async()=>(await page.evaluate(()=>window.fixture.read())).filter(e=>e.type==='submit')
 const measure=()=>page.evaluate(()=>{
  const control=document.querySelector('#neighbor button'),label=control.firstElementChild
  const field=document.getElementById('title').parentElement
  const pill=field.querySelector(':scope > span.absolute[aria-hidden=true]')
  const a=control.getBoundingClientRect(),b=pill.getBoundingClientRect(),f=field.getBoundingClientRect(),l=label.getBoundingClientRect()
  const at=(x,y)=>document.elementFromPoint(x,y)
  const midpoint=r=>[r.left+r.width/2,r.top+r.height/2]
  const shared={left:Math.max(a.left,b.left),right:Math.min(a.right,b.right),top:Math.max(a.top,b.top),bottom:Math.min(a.bottom,b.bottom)}
  const x=(shared.left+shared.right)/2,y=(shared.top+shared.bottom)/2
  const point=at(x,y)
  return {gap:a.top-f.bottom,samePaint:shared.left<shared.right&&shared.top<shared.bottom,
   labelUncovered:l.right<shared.left&&label.contains(at(...midpoint(l))),visibleAction:a.width>0&&a.height>0&&a.bottom<=innerHeight,
   x,y,recipient:control.contains(point)?'button':point===pill?'pill':point?.tagName,
   boxes:[a.toJSON(),b.toJSON(),f.toJSON()],pillPointer:getComputedStyle(pill).pointerEvents}
 })
 const expectedSubmission=[{type:'submit',trust:true,payload:[['action','send']]}]
 try{
  for(const mode of ['mouse','touch'])for(const kind of ['native','server']){
   const caseName=mode+' '+kind
   await page.setViewportSize({width:mode==='mouse'?393:320,height:380})
   await page.emulateMedia({colorScheme:kind==='native'?'light':'dark',forcedColors:mode==='touch'?'active':'none'})
   await page.evaluate(kind=>window.fixture.prepare(kind),kind)
   const message=kind==='native'?'A title is required':'Title already exists'
   await page.getByRole('button',{name:kind==='native'?'Check title':'Report server error'}).click()
   await pill.waitFor()
   assert.equal(await pill.textContent(),message)
   assert.deepEqual(await pill.evaluate(el=>[el.tagName,el.getAttribute('aria-hidden'),el.tabIndex,el.children.length]),['SPAN','true',-1,0])
   await pill.evaluate(async el=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    await Promise.all(el.getAnimations().map(a=>a.finished))
   })
   const expected={name:'Title',description:message,invalid:'true',live:[message]}
   assert.deepEqual(await observe(),expected)
   await clear()
   await target.press('Enter')
   assert.deepEqual(await submissions(),expectedSubmission,caseName+' visible neighbor still works by keyboard')
   await clear()
   const where=await measure()
   assert(Math.abs(where.gap)<1&&where.samePaint&&where.labelUncovered&&where.visibleAction,
    caseName+' the zero-gap fixture must show the button and label while its box intersects the pill')
   const box=await label.boundingBox()
   if(mode==='mouse')await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
   else await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
   assert.deepEqual(await submissions(),expectedSubmission,caseName+' visibly unobstructed control submits')
   await clear()
   if(mode==='mouse')await page.mouse.click(where.x,where.y)
   else await page.touchscreen.tap(where.x,where.y)
   const actual=await submissions()
   if(where.recipient!=='button'||JSON.stringify(actual)!==JSON.stringify(expectedSubmission)){
    failures.push({caseName,recipient:where.recipient,actual,pillPointer:where.pillPointer})
   }
   assert.deepEqual((await measure()).boxes,where.boxes,caseName+' hit-testing does not change geometry')
   assert.deepEqual(await observe(),expected,caseName+' the neighboring action does not consume or duplicate the error')
   assert(await pill.isVisible())
   console.log(caseName,{recipient:where.recipient,zeroGap:where.gap,submitCount:actual.length,geometry:where.boxes.map(({x,y,width,height})=>[x,y,width,height])})
  }
 }finally{await cdp.detach()}
},{hasTouch:true})
assert.deepEqual(failures,[],'The visible validation pill must not intercept another form’s submit action')
console.log('PASS: noninteractive visual feedback preserves browser-native mouse/touch actions in a neighboring form')
