// Default CSS, real media environment + inputs. The browser's app clock
// advances deterministically only to interrupt a still-queued intro delay.
import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/date-reel-motion.mjs',async page=>{
 const query='(prefers-reduced-motion: reduce)'
 const group=page.getByRole('group',{name:'Date and time'})
 const minute=page.getByRole('spinbutton',{name:'Minute',exact:true})
 const initial='2026-12-14T09:30'
 const value=()=>page.locator('input[name=date]').inputValue()
 const updates=()=>page.evaluate(()=>window.dateUpdates)
 const state=()=>page.evaluate(()=>window.reelStats())
 await page.clock.install()
 await page.clock.pauseAt(new Date(await page.evaluate(()=>Date.now()+1000)))
 await page.evaluate(query=>{
  const media=window.matchMedia,request=window.requestAnimationFrame,cancel=window.cancelAnimationFrame
  const counts={media:0,requests:0,fires:0,cancels:0}
  // The isolated fixture has no other app frame loop. No callback is kept
  // alive by the probe; only numbers are retained.
  window.matchMedia=function(q){
   if(q===query)counts.media++
   return media.call(this,q)
  }
  window.requestAnimationFrame=function(fn){
   counts.requests++
   return request.call(this,function(t){counts.fires++;return fn.call(this,t)})
  }
  window.cancelAnimationFrame=function(id){counts.cancels++;return cancel.call(this,id)}
  window.reelStats=()=>({...counts})
 },query)
 const delta=(a,b)=>Object.fromEntries(Object.keys(a).map(k=>[k,b[k]-a[k]]))
 const advance=ms=>page.clock.runFor(ms)
 const shown=group.locator('[role=spinbutton] > span:first-of-type[style*="opacity: 1"]')
 const center=el=>el.scrollIntoView({behavior:'instant',block:'center'})
 const settled=async n=>{
  assert.equal(await value(),'2026-12-14T09:'+n)
  assert.equal(await minute.getAttribute('aria-valuetext'),n)
  assert.deepEqual(await minute.evaluate(el=>[...el.querySelectorAll(':scope > span > span')].filter(cell=>{
   const m=new DOMMatrixReadOnly(cell.style.transform)
   return m.a===1&&m.d===1&&m.f===0
  }).map(cell=>cell.textContent)),[n,n])
 }
 const pristine=await state()
 await advance(128)
 assert.deepEqual(await state(),pristine,'An unrevealed date has no app clock')
 await group.evaluate(center)
 await shown.nth(4).waitFor({state:'attached'})
 await advance(192)
 const before=await state()
 assert(before.fires>=10,'The regular intro must be active before switching the media setting')
 assert.equal(await value(),initial)
 await page.emulateMedia({reducedMotion:'reduce'})
 await advance(320)
 const reduced=delta(before,await state())
 await settled('30')
 assert.deepEqual(await updates(),[],'Finishing a decorative entry must not emit a date')
 const idle=await state()
 await advance(500)
 assert.deepEqual(await state(),idle)

 await minute.press('ArrowUp')
 await settled('35')
 const b=await minute.boundingBox()
 await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2-45)
 await settled('30')
 assert.deepEqual(await updates(),['2026-12-14T09:35',initial])

 await page.emulateMedia({reducedMotion:'no-preference'})
 const beforeNormal=await state()
 await minute.press('ArrowUp')
 await advance(64)
 assert.equal(await value(),initial,'A live media query must resume normal motion, not get stuck in reduced mode')
 const active=await state()
 await advance(1500)
 await settled('35')
 const normal=delta(beforeNormal,await state())
 assert(normal.fires>active.fires-beforeNormal.fires)
 assert.deepEqual(await updates(),['2026-12-14T09:35',initial,'2026-12-14T09:35'])

 // Changing preference during an actual action may settle it sooner, but
 // must not lose the value or replay its notification on a later frame.
 await minute.press('ArrowUp')
 await advance(48)
 assert.equal(await value(),'2026-12-14T09:35')
 await page.emulateMedia({reducedMotion:'reduce'})
 await advance(40)
 await settled('40')
 await advance(140)
 const committed=['2026-12-14T09:35',initial,'2026-12-14T09:35','2026-12-14T09:40']
 assert.deepEqual(await updates(),committed)
 await page.emulateMedia({reducedMotion:'no-preference'})
 await minute.press('ArrowUp')
 await page.evaluate(()=>window.unmountDate())
 const unmounted=await state()
 await advance(1500)
 assert.deepEqual(await state(),unmounted)
 assert.equal(await page.getByRole('spinbutton').count(),0)
 assert.deepEqual(await updates(),committed)
 console.log(JSON.stringify({visibleIntro:delta(pristine,before),reduced,idle,normal,unmounted}))
 if(!process.argv.includes('--observe')){
  assert.equal(before.media-pristine.media,1,'One live reduced-motion object per whole date control')
  assert.equal(reduced.media,0,'Do not allocate media queries while animating')
  assert.equal(reduced.fires,1,'The first reduced-motion frame should end all delayed entrance work')
  assert.equal(reduced.requests,0,'Do not request another frame after the preference changes')
 }
 console.log('PASS: real media change during a queued intro, snapped lens without a fake change, live keyboard/touch, and idle unmount')
},{viewport:{width:640,height:640},hasTouch:true,reducedMotion:'no-preference'})
