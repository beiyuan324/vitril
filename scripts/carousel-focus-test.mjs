import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

// The non-looping consumer has an input inside every slide, including the
// current slide. Its arrows are native buttons and really become disabled.
await checkComponentPage('scripts/fixtures/input-edges.mjs', async page=>{
 const c=page.locator('[aria-roledescription=carousel]')
 const viewport=c.locator(':scope > [tabindex="0"]')
 const dot=i=>c.getByRole('radio',{name:'Card '+i})
 const previous=c.getByRole('button',{name:'Previous slide'})
 const next=c.getByRole('button',{name:'Next slide'})
 const play=c.getByRole('button',{name:'Start slide rotation'})
 const field=c.getByRole('textbox',{name:'Card 3'})
 const after=page.locator('#outside')
 const key=k=>page.keyboard.press(k)
 const set=data=>page.evaluate(data=>edges.change(data),data)
 await page.evaluate(()=>{
  document.body.style.paddingBlock='240px'
  const button=document.createElement('button')
  button.id='outside'
  button.textContent='Continue'
  document.body.append(button)
 })
 const setup=async index=>{
  await set({ids:[1,2,3,4],index,clearTurns:true})
  await c.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 }
 const check=async (target,index,turns)=>{
  const state=await page.evaluate(()=>edges.snapshot())
  assert.equal(state.index,index)
  assert.deepEqual(state.turns,turns)
  const selected=await c.locator('[role=radio][aria-checked=true][tabindex="0"]').evaluateAll(els=>els.map(el=>Number(el.dataset.value)))
  assert.deepEqual(selected,await c.getByRole('radio').count()?[index]:[])
  const active=await page.evaluate(()=>document.activeElement.ariaLabel||document.activeElement.tagName)
  assert(await target.evaluate(el=>el===document.activeElement),'Unexpected focus: '+active)
  assert(await target.evaluate(el=>{
   const r=el.getBoundingClientRect(),style=getComputedStyle(el)
   return el.matches(':focus-visible') && (style.boxShadow!=='none'||style.outlineStyle!=='none') &&
    r.top>=0 && r.bottom<=innerHeight && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
  }),'Keyboard focus must remain visible')
 }
 await setup(2)
 await next.focus()
 const top=await page.evaluate(()=>scrollY)
 await key('Enter')
 assert(await next.isDisabled())
 await check(dot(4),3,[3])
 assert.equal(await page.evaluate(()=>scrollY),top)
 await key('ArrowLeft')
 await check(dot(3),2,[3,2])
 await key('Tab')
 await check(next,2,[3,2])

 await setup(1)
 await previous.focus()
 await key('Space')
 assert(await previous.isDisabled())
 await check(dot(1),0,[0])
 await key('Tab')
 await check(next,0,[0])

 await setup(3)
 await dot(4).focus()
 await set({ids:[1,2,3]})
 await check(dot(3),2,[2])
 await set({ids:[3,1,2],clearTurns:true})
 await check(dot(2),2,[])
 await setup(2)
 await field.focus()
 await set({ids:[1,2,4]})
 await check(viewport,2,[])
 await key('ArrowLeft')
 await check(viewport,1,[1])
 await play.focus()
 await set({ids:[1],clearTurns:true})
 await check(dot(1),0,[0])
 await key('Tab')
 await check(after,0,[0])
 await dot(1).focus()
 await set({ids:[],clearTurns:true})
 await check(viewport,0,[])
 await key('Tab')
 await check(after,0,[])

 // Move focus intentionally in the same update, before nextTick recovery.
 await setup(2)
 await field.focus()
 await page.evaluate(()=>{
  const change=edges.change({ids:[1,2,4]})
  queueMicrotask(()=>document.querySelector('#outside').focus({preventScroll:true}))
  return change
 })
 await check(after,2,[])
 await set({ids:[1]})
 await check(after,0,[0])
 console.log('PASS: carousel endpoint, removed slide and dot focus, empty/one slide, Tab continuation and external focus')
},{viewport:{width:460,height:760}})
