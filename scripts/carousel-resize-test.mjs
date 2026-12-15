// Run on the production Demo. Chromium can finish a smooth turn at the
// old pixel coordinate even when the carousel grew during that turn.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
import {checkComponentPage} from './component-test-page.mjs'

const server=await preview({configFile:false,logLevel:'error',preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const size=width=>({width,height:860})
 const page=await browser.newPage({viewport:size(393),hasTouch:true,reducedMotion:'no-preference',isMobile:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(5500)
 await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort())
 await page.goto(origin+'/demo')
 await page.locator('#app[data-vue-ready=true]').waitFor()
 const c=page.locator('[aria-roledescription=carousel]')
 const v=c.locator(':scope > [tabindex="0"]')
 const center=()=>v.evaluate(async el=>{
  await document.fonts.ready
  el.scrollIntoView({block:'center',behavior:'instant'})
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
 })
 const check=async name=>{
  await page.waitForTimeout(155) // include the normal post-scroll debounce
  const result=await c.evaluate(el=>{
   const view=el.firstElementChild
   const middle=node=>{const r=node.getBoundingClientRect();return r.x+r.width/2}
   const slides=[...view.children]
   const distance=slides.map(node=>Math.abs(middle(node)-middle(view)))
   const closest=slides[distance.indexOf(Math.min(...distance))]
   return {
    nearest:closest.querySelector('h4').textContent,
    stops:[...el.querySelectorAll('[role=radio][aria-checked=true][tabindex="0"]')].map(node=>node.ariaLabel),
    focused:document.activeElement===view,
   }
  })
  assert.deepEqual(result,{nearest:name,stops:[name],focused:true})
 }
 await center()
 await v.focus()
 await v.evaluate(el=>{
  window.events={moved:false,ends:0}
  el.addEventListener('scroll',()=>{if(el.scrollLeft>0&&el.scrollLeft<el.scrollWidth-el.clientWidth)window.events.moved=true})
  el.addEventListener('scrollend',()=>window.events.ends++)
 })
 const key=k=>page.keyboard.press(k)
 for(const widths of [[1280],[900,1280]]){
  await page.setViewportSize(size(393))
  await center()
  await key('Home')
  await page.waitForFunction(()=>document.querySelector('[aria-roledescription=carousel]').firstElementChild.scrollLeft===0)
  await check('Spectrum')
  await page.evaluate(()=>window.events={moved:false,ends:0})
  await key('End')
  await page.waitForFunction(()=>window.events.moved)
  for(const width of widths)await page.setViewportSize(size(width))
  await center()
  await page.waitForFunction(()=>window.events.ends>0)
  await check('Night')
 }
 // emulateMedia returns before the MediaQueryList change can reach the page.
 await page.evaluate(()=>{
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>window.reduced=e.matches,{once:true})
 })
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.waitForFunction(()=>window.reduced)
 await key('Home')
 assert.equal(await v.evaluate(el=>el.scrollLeft),0,'Reduced motion must jump immediately')
 await page.setViewportSize(size(393))
 await center()
 await check('Spectrum')
 await key('End')
 await page.setViewportSize(size(1280))
 await center()
 await check('Night')
 assert.deepEqual(errors,[])
 console.log('PASS: resized single/double turns, scrollend geometry, focus, selected label and reduced motion')
} finally {await browser?.close();await server.close()}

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
