import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/input-edges.mjs',async page=>{
 const set=data=>page.evaluate(data=>edges.change(data),data)
 const c=page.locator('[aria-roledescription=carousel]')
 const view=c.locator(':scope > [tabindex="0"]')
 const resize=(vertical,wide)=>page.evaluate(({vertical,wide})=>{
  document.documentElement.style.fontSize=vertical&&wide?'32px':'16px'
  document.querySelector('form').style.width=!vertical&&wide?'960px':'380px'
 },{vertical,wide})
 // The last case also outlasts the usual 650ms programmatic-scroll window.
 for(const [vertical,replacement,count] of [[false,false,4],[false,true,4],[true,false,4],[true,true,4],[false,false,10]]){
  await resize(vertical,false)
  await set({ids:Array.from({length:count},(_,i)=>i+1),orientation:vertical?'vertical':'horizontal',index:0,clearTurns:true})
  await view.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await view.focus()
  await page.waitForFunction(()=>{
   const el=document.querySelector('[aria-roledescription=carousel]').firstElementChild
   return Math.abs(el.scrollLeft)<1&&Math.abs(el.scrollTop)<1
  })
  await view.evaluate(el=>{
   window.turnEnded=false
   el.onscrollend=()=>{if(el.scrollLeft>0||el.scrollTop>0)window.turnEnded=true}
  })
  await page.keyboard.press('End')
  await page.waitForFunction(vertical=>{
   const el=document.querySelector('[aria-roledescription=carousel]').firstElementChild
   const pos=vertical?el.scrollTop:el.scrollLeft
   return pos>0&&pos<(vertical?el.scrollHeight-el.clientHeight:el.scrollWidth-el.clientWidth)
  },vertical)
  await resize(vertical,true)
  if(replacement)await set({index:1})
  await page.waitForFunction(()=>window.turnEnded)
  await page.waitForTimeout(155) // include the last debounce
  const index=replacement?1:count-1
  const state=await page.evaluate(()=>edges.snapshot())
  assert.equal(state.index,index)
  assert.deepEqual(state.turns,[count-1],'Reflow must not write a second index upstream')
  assert.equal(await c.locator('[aria-checked=true]').getAttribute('aria-label'),'Card '+(index+1))
  const closest=await view.evaluate((el,vertical)=>{
   const offsets=[...el.children].map(node=>Math.abs(vertical?
    node.offsetTop+node.offsetHeight/2-el.clientHeight/2-el.scrollTop:
    node.offsetLeft+node.offsetWidth/2-el.clientWidth/2-el.scrollLeft))
   return offsets.indexOf(Math.min(...offsets))
  },vertical)
  assert.equal(closest,index)
 }
 console.log('PASS: horizontal/vertical reflow respects controlled turns and parent replacements')
},{viewport:{width:1100,height:1000},hasTouch:true,reducedMotion:'no-preference'})
