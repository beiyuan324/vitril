import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

for(const [width,font,colorScheme] of [[320,32,'light'],[320,32,'dark'],[740,16,'light']]){
 await checkComponentPage('scripts/fixtures/range-side-by-side.mjs',async page=>{
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:font,fixed:font*.8125}})
  await page.locator('html').evaluate((el,color)=>{el.dataset.theme=color;el.style.colorScheme=color},colorScheme)
  const ranges=[
   page.getByRole('slider',{name:'Mikrofonverstärkungseinstellung',exact:true}),
   page.getByRole('slider',{name:'Helligkeit',exact:true}),
  ]
  const geo=range=>range.evaluate(el=>{
   const [rail,thumb]=el.querySelectorAll(':scope > span')
   const heading=el.parentElement.previousElementSibling
   const ink=document.createRange()
   ink.selectNodeContents(heading.firstElementChild)
   const r=node=>node.getBoundingClientRect().toJSON()
   return {area:r(el),rail:r(rail),thumb:r(thumb),ink:ink.getBoundingClientRect().toJSON(),
    label:r(heading.firstElementChild),counter:r(heading.lastElementChild),column:r(el.closest('section')),
    doc:document.documentElement.scrollWidth}
  })
  const value=async(range,n)=>assert.equal(Number(await range.getAttribute('aria-valuenow')),n)
  for(const forcedColors of ['none','active']){
   await page.emulateMedia({forcedColors})
   for(const [index,range] of ranges.entries()){
    await range.press('Home')
    await value(range,0)
    const low=await geo(range)
    await range.press('End')
    await value(range,100)
    const high=await geo(range)
    for(const box of [low,high]){
     assert(box.thumb.left>=box.rail.left-.5&&box.thumb.right<=box.rail.right+.5,'Thumb escaped its rail')
     assert(box.ink.right<=box.label.right+.5&&box.counter.right<=box.column.right+.5,'Caption or count escaped its column')
     assert(box.label.right<=box.counter.left+.5,'A long label covers the count')
     assert.equal(box.doc,width,'Document must not overflow at enlarged browser text')
    }
    assert(high.thumb.left-low.thumb.left>=Math.min(16,high.rail.width*.25),'The two endpoint markers must be perceptibly distinct')
    if(width===740)assert.equal(high.thumb.width,index===0?49.5:107.25,'Unconstrained design thumb width')
    // A quarter of the actual rail must still produce a 25-point drag.
    await range.press('Home')
    for(let i=0;i<5;i++)await page.keyboard.press('PageUp')
    await value(range,50)
    const rect=(await geo(range)).rail
    const x=rect.left+rect.width/2,y=rect.top+rect.height/2,to=x+rect.width/4
    if(index===0){
     await page.mouse.move(x,y);await page.mouse.down()
     await page.mouse.move(to,y,{steps:4});await page.mouse.up()
    }else{
     await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:1}]})
     await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:to,y,id:1}]})
     await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }
    await value(range,75)
   }
  }
  await cdp.detach()
 },{viewport:{width,height:240},hasTouch:true,colorScheme,reducedMotion:'reduce'})
}
console.log('PASS: double browser text, two columns, long name, distinct contained endpoints, normal geometry and proportional mouse/touch')
