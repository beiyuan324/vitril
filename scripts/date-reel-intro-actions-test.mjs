// Actual Chromium touch, keyboard and wheel events; freeze only the app's
// clock to release a repeatable flick and scroll away before it settles.
import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/date-reel-motion.mjs',async page=>{
 const minute=page.getByRole('spinbutton',{name:'Minute',exact:true})
 const cdp=await page.context().newCDPSession(page)
 const touch=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[point]:[]})
 const go=async visible=>{
  // Observe the real viewport, not a mocked intersection or timer.
  const position=await minute.evaluate((el,visible)=>new Promise(resolve=>{
   const io=new IntersectionObserver(records=>{
    const e=records.at(-1)
    if(e.isIntersecting!==visible)return
    io.disconnect()
    const box=el.getBoundingClientRect()
    resolve({x:box.left+box.width/2,y:box.top+box.height/2})
   })
   io.observe(el)
   if(visible)el.scrollIntoView({behavior:'instant',block:'center'})
   else scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})
  }),visible)
  assert.equal(position.y>0,visible)
  return position
 }
 const cells=()=>minute.evaluate(w=>[...w.querySelectorAll(':scope > span > span')].map(c=>[c.style.transform,c.textContent]))
 const updates=()=>page.evaluate(()=>window.dateUpdates)
 const value=n=>'2026-12-14T09:'+n
 const check=async n=>{
  assert.equal(await page.locator('input[name=date]').inputValue(),value(n))
  assert.equal(await minute.getAttribute('aria-valuetext'),n)
  assert.deepEqual(await minute.evaluate(w=>[...w.querySelectorAll(':scope > span > span')].filter(c=>{
   const m=new DOMMatrixReadOnly(c.style.transform)
   return m.a===1&&m.d===1&&m.f===0
  }).map(c=>c.textContent)),[n,n])
 }
 await page.clock.install()
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)))
 let point=await go(true)
 await page.clock.runFor(720)
 // A contact that interrupts the entry owns the surface until it releases.
 await touch('touchStart',point)
 await touch('touchMove',{...point,y:point.y-28})
 const held=await cells()
 await go(false)
 await page.clock.runFor(120)
 assert.deepEqual(await cells(),held)
 await go(true)
 await touch('touchCancel')
 await page.clock.runFor(2000)
 await check('30')
 assert.deepEqual(await updates(),[])

 // A 44px flick in 40ms (from touch-down) glides ten steps, not one
 // at the release coordinate. It must still commit once while offscreen.
 point=await go(true)
 await touch('touchStart',point)
 await touch('touchMove',{...point,y:point.y-16})
 await page.clock.runFor(40)
 await touch('touchMove',{...point,y:point.y-44})
 await touch('touchEnd')
 const expected=[]
 const commitAway=async n=>{
  const before=await cells()
  await page.clock.runFor(64)
  assert.notDeepEqual(await cells(),before)
  assert.deepEqual(await updates(),expected)
  await go(false)
  assert.deepEqual(await updates(),expected,'Do not fast-forward a user action on exit')
  await page.clock.runFor(4000)
  expected.push(value(n))
  assert.deepEqual(await updates(),expected)
  await check(n)
  await go(true)
  await page.clock.runFor(120)
  await check(n)
  assert.deepEqual(await updates(),expected)
 }
 await commitAway('20')
 await minute.focus()
 await page.keyboard.press('ArrowUp')
 await commitAway('25')
 await page.mouse.move(point.x,point.y)
 await minute.evaluate(el=>{window.wheelDelivered=new Promise(resolve=>el.addEventListener('wheel',()=>resolve(true),{once:true}))})
 await page.mouse.wheel(0,60)
 assert(await minute.evaluate(()=>window.wheelDelivered))
 await commitAway('30')
 await page.evaluate(()=>window.unmountDate())
 await page.clock.runFor(3500)
 assert.deepEqual(await updates(),expected)
 await cdp.detach()
},{viewport:{width:640,height:640},hasTouch:true,reducedMotion:'no-preference'})
console.log('PASS: active contact, touch cancel, offscreen user glide, keyboard and wheel each settle once')
