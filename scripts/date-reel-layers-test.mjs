// Run after building the production demo: node scripts/date-reel-layers-test.mjs
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'
import {preview} from 'vite'

const port=4372
const server=await preview({configFile:false,logLevel:'error',build:{outDir:'dist'},preview:{host:'127.0.0.1',port,strictPort:true}})
const errors=[]
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 for (const reduced of [false,true]) {
  const p=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:reduced?'reduce':'no-preference'})
  p.setDefaultTimeout(11000)
  p.on('pageerror',e=>errors.push(e.message))
  assert((await p.goto('http://127.0.0.1:'+port+'/demo'))?.ok())
  await p.locator('#app[data-vue-ready=true]').waitFor({state:'attached'})
  const group=p.getByRole('group',{name:'Date and time',exact:true})
  const minute=group.getByRole('spinbutton',{name:'Minute',exact:true})
  const others=group.locator('[role=spinbutton]:not([aria-label=Minute])')
  const hintCount=scope=>scope.evaluateAll(wheels=>wheels.flatMap(w=>[...w.querySelectorAll(':scope > span > span')]).filter(cell=>getComputedStyle(cell).willChange.includes('transform')).length)
  const waitActive=()=>p.waitForFunction(()=>{
   const cell=document.querySelector('[role=spinbutton][aria-label=Minute] > span > span')
   return cell && getComputedStyle(cell).willChange.includes('transform')
  })
  const waitIdle=()=>p.waitForFunction(()=>[...document.querySelectorAll('[role=spinbutton] > span > span')].every(el=>!getComputedStyle(el).willChange.includes('transform')))
  const checkValue=async n=>{
   await group.locator('[aria-label=Minute][aria-valuenow="'+n+'"]').waitFor()
   assert.equal(await minute.getAttribute('aria-valuetext'),String(n))
   await p.getByText('2026-12-14T09:'+n,{exact:true}).waitFor({state:'attached'})
   await waitIdle()
   // Removing will-change alone is insufficient: a trivial 3D translation can also keep cells promoted.
   const idle=await minute.evaluate(w=>{
    const cells=[...w.querySelectorAll(':scope > span > span')]
    const centered=cells.filter(el=>{
     const matrix=new DOMMatrixReadOnly(getComputedStyle(el).transform)
     return matrix.a===1 && matrix.d===1 && Math.abs(matrix.f)<.01
    })
    return {depth:cells.some(el=>/translate3d|translateZ|matrix3d/i.test(el.style.transform)),
     centered:centered.map(el=>el.textContent)}
   })
   assert.equal(idle.depth,false,'Settled cells must not force a 3D transform')
   assert.deepEqual(idle.centered,[String(n),String(n)],'Both wheel and lens must show the selected value')
  }
  assert.equal(await group.getByRole('spinbutton').count(),5)
  assert.equal(await group.locator('[role=spinbutton] > span > span').count(),110)
  assert.equal(await hintCount(group.getByRole('spinbutton')),0,'Mounted offscreen date wheels must not request layers')
  assert.equal(await minute.getAttribute('aria-valuemin'),'0')
  assert.equal(await minute.getAttribute('aria-valuemax'),'55')
  await minute.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  if(!reduced)await waitActive()
  await checkValue(30)
  await minute.press('ArrowUp')
  if(!reduced)await waitActive()
  else assert.equal(await hintCount(minute),0)
  await checkValue(35)
  assert(await minute.evaluate(el=>document.activeElement===el))
  await minute.hover()
  await p.mouse.wheel(0,60)
  await checkValue(40)
  const box=await minute.boundingBox()
  assert(box)
  const x=box.x+box.width/2,y=box.y+box.height/2
  await p.mouse.move(x,y);await p.mouse.down()
  await p.mouse.move(x,y-42,{steps:4})
  if(!reduced)await waitActive()
  assert.equal(await hintCount(minute),reduced?0:22,'Only an active, motion-enabled wheel requests cell layers')
  assert.equal(await hintCount(others),0,'Inactive date wheels must not request layers')
  if(!reduced){
   await p.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}))
   await p.waitForFunction(()=>document.querySelector('[role=spinbutton]').getBoundingClientRect().bottom<0)
   await waitIdle()
   await minute.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
   await waitActive()
  }
  await p.waitForTimeout(120) // release at rest so the gesture has no flick velocity
  await p.mouse.up()
  await checkValue(45)
  await p.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: visible date-reel motion, keyboard, wheel, drag, offscreen and reduced-motion layer lifetimes')
} finally {await browser?.close();await server.close()}
