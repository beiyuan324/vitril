import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

// Keep the pointer down across an actual Vue prop update. An old tap must not
// be interpreted against a newly selected minute or differently spaced wheel.
await checkComponentPage('scripts/fixtures/date-reel-control.mjs', async page => {
 const cdp = await page.context().newCDPSession(page)
 const configure = data => page.evaluate(data => window.deadline.configure(data), data)
 const spin = name => page.getByRole('spinbutton',{name,exact:true})
 const minute = spin('Minute')
 const press = async (column=minute) => {
  const box = await column.boundingBox()
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
   {x:box.x+box.width/2,y:box.y+box.height/2+41},
  ]})
  await column.and(page.locator(':focus')).waitFor()
 }
 const release = () => cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 const check = async (value,events,column=minute,label=value.slice(-2)) => {
  assert.deepEqual(await page.evaluate(() => window.deadline.read()), {value,form:value,events})
  assert.equal(await column.getAttribute('aria-valuetext'),label)
  const face = await column.evaluate(el=>[...el.lastElementChild.children].filter(cell=>{
   const m = new DOMMatrixReadOnly(cell.style.transform)
   return m.a===1 && m.d===1 && !m.f
  }).map(cell=>cell.textContent))
  assert.deepEqual(face,[label])
 }
 for (const [start,patch,expected] of [
  ['09:30',{value:'10:15'},'10:15'],
  ['09:30',{step:10},'09:30'],
  ['09:00',{step:10},'09:00'], // same index, different meaning of the adjacent row
 ]) {
  await configure({value:start,step:5,min:'09:00'})
  await press()
  await configure(patch)
  await release()
  await check(expected,[])
 }
 await configure({value:'09:30',min:'09:20',step:5,accept:false})
 await press()
 await release()
 await check('09:30',['09:35'])
 await configure({accept:true})
 await press()
 await release()
 await check('09:35',['09:35'])
 await minute.press('Home')
 await minute.press('ArrowDown')
 await check('09:20',['09:35','09:20'])
 await spin('Hour').press('End')
 await minute.press('ArrowUp')
 await check('10:40',['09:35','09:20','10:40'])
 await configure({mode:'datetime',value:'2024-02-29T09:30',min:'2023-03-01T09:20',max:'2025-02-27T10:40'})
 await spin('Year').press('Home')
 await spin('Year').press('End')
 await check('2025-02-27T10:40',['2023-03-01T09:20','2025-02-27T10:40'])
 // The year index and option count stay constant while the range shifts.
 const year = spin('Year')
 await configure({mode:'date',min:'2020-01-01',max:'2025-12-31',value:'2022-05-03'})
 await press(year)
 await configure({min:'2021-01-01',max:'2026-12-31',value:'2023-05-03'})
 await release()
 await check('2023-05-03',[],year,'2023')
 await press(year)
 await release()
 await check('2024-05-03',['2024-05-03'],year,'2024')
 await cdp.detach()
 console.log('PASS: parent replacement, step and range changes, accepted/rejected taps, clipped ISO dates and form values')
}, {viewport:{width:440,height:840},hasTouch:true,isMobile:true})
