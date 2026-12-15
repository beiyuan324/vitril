import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,logLevel:'error',
 build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const cases=[
  [{width:320,height:300},'reduce','Popover'],
  [{width:320,height:300},'no-preference','打开对话框'],
  [{width:1280,height:820},'no-preference','Popover'],
  [{width:1280,height:820},'reduce','打开对话框'],
 ]
 for(const [viewport,reducedMotion,kind] of cases){
  const page=await browser.newPage({viewport,reducedMotion,hasTouch:true})
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.setDefaultTimeout(7000)
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const chapter=name=>page.getByRole('navigation',{name:'演示章节'}).locator('a[href="#'+name+'"]')
  const button=name=>page.getByRole('button',{name,exact:true})
  const trigger=button(kind)
  const popover=kind==='Popover'
  const outer=popover?page.locator('[role=dialog][data-glass-popup]'):page.getByRole('dialog',{name:'复杂弹层'})
  const active=node=>node.and(page.locator(':focus'))
  const focusWithin=node=>node.and(page.locator(':focus-within'))
  const nested=popover?page.getByRole('menu'):page.getByRole('listbox')
  async function openNested(){
   await trigger.press('Enter')
   await outer.waitFor()
   if(popover)await button('内层菜单').press('Enter')
   else await page.getByRole('combobox',{name:'对话框内角色'}).press('Enter')
   await focusWithin(nested).waitFor()
  }
  async function checkChapter(name){
   await page.waitForURL(origin+'/demo#'+name)
   await active(chapter(name)).waitFor()
   await nested.waitFor({state:'detached'})
   await outer.waitFor({state:'detached'})
   const hit=await active(chapter(name)).evaluate(el=>{
    const r=el.getBoundingClientRect()
    const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
    return {matches:el.contains(hit),x:r.left+r.width/2,y:r.top+r.height/2,scroll:scrollY,hit:hit?.outerHTML.slice(0,350)}
   })
   assert(hit.matches,'The active destination chapter must be visible and hittable: '+JSON.stringify(hit))
   assert.equal(await active(chapter(name)).getAttribute('aria-current'),'location')
  }
  await chapter('forms').press('Enter')
  await page.waitForURL(origin+'/demo#forms')
  await page.waitForFunction(()=>scrollY>200)
  await page.evaluate(async()=>{for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)})
  const formsY=await page.evaluate(()=>scrollY)
  await chapter('layers').press('Enter')
  await page.waitForURL(origin+'/demo#layers')
  await page.waitForFunction(y=>scrollY>y+300,formsY)
  await page.evaluate(async()=>{for(let i=0;i<3;i++)await new Promise(requestAnimationFrame)})
  const layersY=await page.evaluate(()=>scrollY)
  assert(layersY>formsY+300)
  await openNested()
  const leavingY=await page.evaluate(()=>scrollY)
  await page.goBack()
  await checkChapter('forms')
  const backY=await page.evaluate(()=>scrollY)
  await page.keyboard.press('Escape')
  assert(Math.abs((await page.evaluate(()=>scrollY))-backY)<=2,'Escape cannot return to the retired example')
  assert(backY+300<leavingY,'Back must display the earlier chapter, not the closed trigger: '+JSON.stringify({viewport,reducedMotion,kind,formsY,layersY,leavingY,backY}))
  // Keep a second layer open while moving forward: the destination, not the
  // source trigger, should receive focus in both directions.
  await openNested()
  await page.goForward()
  await checkChapter('layers')
  await trigger.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  const {x,y}=await trigger.evaluate(el=>{
   const r=el.getBoundingClientRect()
   return {x:r.left+r.width/2,y:r.top+r.height/2}
  })
  await page.touchscreen.tap(x,y)
  await outer.waitFor()
  await page.keyboard.press('Escape')
  await outer.waitFor({state:'detached'})
  // A normal close, with no chapter change, still returns to its trigger.
  await active(trigger).waitFor()
  assert.deepEqual(errors,[])
  await page.close()
 }
 console.log('PASS: Back/Forward close old Demo scopes without changing destination; keyboard focus, touch reopen, normal Escape remain intact')
}finally{await browser?.close();await server.close()}
