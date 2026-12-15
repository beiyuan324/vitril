import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

// Wrapper attributes aren't a meaningful name or description for the actual
// slider control. Check Chromium's accessibility node for announcements.
async function accessibility(page){
 const session=await page.context().newCDPSession(page)
 try{
  const {root}=await session.send('DOM.getDocument')
  const {nodeId}=await session.send('DOM.querySelector',{nodeId:root.nodeId,selector:'#tax [role="slider"]'})
  const {nodes}=await session.send('Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false})
  const node=nodes.find(n=>n.role?.value==='slider')
  if(!node)throw Error('The role=slider node is absent from the accessibility tree')
  return {name:node.name?.value,description:node.description?.value,value:node.value?.value}
 }finally{await session.detach()}
}
await checkComponentPage('scripts/fixtures/range-slider-aria.mjs',async page=>{
 const host=page.locator('#tax'),slider=host.getByRole('slider')
 const update=patch=>page.evaluate(patch=>rangeAudit.assign(patch),patch)
 const read=()=>page.evaluate(()=>rangeAudit.read())
 const focus=()=>slider.evaluate(el=>document.activeElement===el)
 // Chromium's CDP export omits valuetext even for a directly authored
 // role=slider. Check its ARIA reflection on the interactive node.
 const valueText=()=>slider.evaluate(el=>el.ariaValueText)
 const key=k=>page.keyboard.press(k)
 await page.locator('#before').press('Tab')
 assert(await focus())
 assert.deepEqual(await accessibility(page),{name:'Sales tax rate',description:'Whole percentage points',value:5})
 assert.equal(await valueText(),'5 percent')
 assert.deepEqual(await read(),{v:5,changes:[],form:'5'})
 for(const attr of ['aria-label','aria-labelledby','aria-describedby','aria-valuetext'])assert.equal(await host.getAttribute(attr),null)
 await key('ArrowRight')
 assert.deepEqual(await read(),{v:6,changes:[6],form:'6'})
 assert.equal(await slider.getAttribute('aria-valuenow'),'6')
 assert.equal(await valueText(),'6 percent')
 assert.deepEqual(await accessibility(page),{name:'Sales tax rate',description:'Whole percentage points',value:6})

 await update({labelledBy:'tax-title',description:'tax-help tax-limits',visible:'Visible caption'})
 assert(await focus())
 assert.deepEqual(await accessibility(page),{name:'Local rate',description:'Whole percentage points Between 0 and 20 percent',value:6})
 await update({labelledBy:'missing-id'})
 assert.equal((await accessibility(page)).name,'Sales tax rate')
 await update({labelledBy:undefined})
 assert.equal((await accessibility(page)).name,'Sales tax rate')
 await update({name:undefined})
 assert.equal((await accessibility(page)).name,'Visible caption')
 await update({visible:'',description:undefined})
 assert.deepEqual(await accessibility(page),{name:'Range',description:undefined,value:6})
 assert(await focus())
 assert.equal(await page.getByRole('slider',{name:'Volume'}).count(),1)

 const box=await slider.boundingBox()
 assert(box)
 const point=fraction=>({x:box.x+box.width*fraction,y:box.y+box.height*.5})
 const touch=async fraction=>{const {x,y}=point(fraction);await page.touchscreen.tap(x,y)}
 const mouse=async fraction=>{const {x,y}=point(fraction);await page.mouse.click(x,y)}
 await update({disabled:true})
 assert.equal(await slider.getAttribute('aria-disabled'),'true')
 assert.deepEqual(await read(),{v:6,changes:[6],form:null})
 assert.equal(await slider.getAttribute('tabindex'),'-1')
 await touch(.9)
 await mouse(.9)
 assert.deepEqual(await read(),{v:6,changes:[6],form:null})
 await update({disabled:false,group:true})
 assert.equal(await slider.getAttribute('aria-disabled'),'true')
 await touch(.9)
 assert.deepEqual(await read(),{v:6,changes:[6],form:null})

 await update({group:false,readOnly:true})
 await page.locator('#before').press('Tab')
 assert(await focus())
 assert.equal(await slider.getAttribute('aria-readonly'),'true')
 await key('End');await touch(.9);await mouse(.9)
 assert.deepEqual(await read(),{v:6,changes:[6],form:'6'})
 await update({readOnly:false,name:'Sales tax rate'})
 await key('Home')
 await touch(.9)
 await mouse(.15)
 assert.deepEqual(await read(),{v:3,changes:[6,0,18,3],form:'3'})
 assert.deepEqual(await accessibility(page),{name:'Sales tax rate',description:undefined,value:3})
 assert.equal(await valueText(),'3 percent')
 console.log('PASS: Slider AX name, description, value text, dynamic focus, keyboard, touch, mouse, FormData and disabled/read-only')
},{viewport:{width:880,height:600},hasTouch:true,reducedMotion:'reduce'})
