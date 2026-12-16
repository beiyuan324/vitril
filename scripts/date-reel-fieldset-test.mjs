import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/date-reel-fieldset.mjs',async page=>{
 const group=name=>page.getByRole('group',{name:name+' label',exact:true}).and(page.locator('div[role=group]'))
 const wheel=(name,column='Minute')=>group(name).getByRole('spinbutton',{name:column,exact:true})
 const date=wheel('Deadline'),legend=wheel('Exempt'),other=wheel('External')
 const read=()=>page.evaluate(()=>fieldsetReels.read())
 const set=patch=>page.evaluate(patch=>fieldsetReels.set(patch),patch)
 const clear=()=>page.evaluate(()=>fieldsetReels.clear())
 const key=k=>page.keyboard.press(k)
 const labels=async()=>Promise.all([date,other,legend].map(el=>el.getAttribute('aria-valuetext')))
 async function assertState(intervals,source,external,events,shown){
  assert.deepEqual(await read(),{intervals,source,external,events})
  assert.deepEqual(await labels(),shown)
 }
 const failures=[]
 await assertState(['09:30','14:00','11:15'],{exempt:'11:15'},{deadline:'09:30',other:'14:00'},[],['30','00','15'])
 await date.focus()
 await set({disabled:true})
 // The fieldset belongs to one form and the date to the other. It must
 // exclude it from submission and keep current UI/model state immutable.
 assert.equal((await read()).external.deadline,undefined)
 await key('ArrowUp')
 const native=await read()
 if(await date.getAttribute('aria-disabled')!=='true'||native.events.length)
  failures.push({aria:await date.getAttribute('aria-disabled'),native,tabIndex:await date.evaluate(el=>el.tabIndex)})
 assert.deepEqual(failures,[],'A disabled ancestor must disable the composite, not just its form input')
 await group('Deadline').getByRole('spinbutton').evaluateAll(nodes=>nodes.forEach(node=>{
  if(node.tabIndex!==-1)throw Error('Disabled wheel is tabbable')
 }))
 const cdp=await page.context().newCDPSession(page)
 async function touch(column,t){
  const b=await column.boundingBox()
  const points=t==='touchStart'?[{x:b.x+b.width/2,y:b.y+b.height/2+41,id:1}]:[]
  await cdp.send('Input.dispatchTouchEvent',{type:t,touchPoints:points})
 }
 await touch(date,'touchStart')
 await touch(date,'touchEnd')
 await legend.press('ArrowUp')
 await assertState(['09:30','14:00','11:20'],{exempt:'11:20'},{other:'14:00'},[['exempt','11:20']],['30','00','20'])
 await clear()
 // Inserting a new first legend can make the old legend's wheels disabled
 // without touching their DOM nodes or the fieldset disabled attribute.
 await legend.focus()
 await set({lead:true})
 assert.equal(await legend.getAttribute('aria-disabled'),'true')
 await key('ArrowUp')
 await assertState(['09:30','14:00','11:20'],{},{other:'14:00'},[],['30','00','20'])
 await set({lead:false})
 assert.equal(await legend.getAttribute('aria-disabled'),null)
 await legend.press('ArrowUp')
 await assertState(['09:30','14:00','11:25'],{exempt:'11:25'},{other:'14:00'},[['exempt','11:25']],['30','00','25'])
 await clear()

 // A finger that predates the disable cannot commit after re-enable.
 await set({disabled:false})
 await touch(date,'touchStart')
 await date.and(page.locator(':focus')).waitFor()
 await set({disabled:true})
 await set({disabled:false})
 await touch(date,'touchEnd')
 await assertState(['09:30','14:00','11:25'],{exempt:'11:25'},{deadline:'09:30',other:'14:00'},[],['30','00','25'])
 await touch(date,'touchStart');await touch(date,'touchEnd')
 await assertState(['09:35','14:00','11:25'],{exempt:'11:25'},{deadline:'09:35',other:'14:00'},[['deadline','09:35']],['35','00','25'])
 await clear()
 await set({owner:'source',partDisabled:true})
 assert.equal(await date.getAttribute('aria-disabled'),'true')
 await assertState(['09:35','14:00','11:25'],{exempt:'11:25'},{other:'14:00'},[],['35','00','25'])
 await set({partDisabled:false})
 await date.press('ArrowUp')
 await assertState(['09:40','14:00','11:25'],{deadline:'09:40',exempt:'11:25'},{other:'14:00'},[['deadline','09:40']],['40','00','25'])
 // Mouse and ordinary traversal still work after flags and owners change.
 await date.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 const box=await date.boundingBox()
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2+41)
 await assertState(['09:45','14:00','11:25'],{deadline:'09:45',exempt:'11:25'},{other:'14:00'},[['deadline','09:40'],['deadline','09:45']],['45','00','25'])
 await set({disabled:true,lead:true})
 await page.locator('#before').focus()
 await key('Tab')
 await page.locator('#after:focus').waitFor()

 // Opt-in uses each actual ancestor once, not a subtree or idle observer.
 // Legacy text/range callers still observe the disabled attribute only.
 await set({shown:false})
 await page.evaluate(()=>{
  const Native=window.MutationObserver
  const watched=new Map()
  let callbacks=0
  window.MutationObserver=class extends Native{
   constructor(cb){super((records,observer)=>{if(watched.has(observer))callbacks++;cb(records,observer)})}
   observe(target,opts){
    if(target.id==='grouped'||target.id==='legacy')watched.set(this,[target.id,!!opts.childList,!!opts.subtree,[...opts.attributeFilter]])
    super.observe(target,opts)
   }
   disconnect(){watched.delete(this);super.disconnect()}
  }
  window.reelProbes=()=>({watchers:[...watched.values()],callbacks})
 })
 const probes=()=>page.evaluate(()=>reelProbes())
 await set({shown:true,legacy:true,disabled:false,lead:false})
 assert.deepEqual((await probes()).watchers,[
  ['grouped',true,false,['disabled']],['grouped',true,false,['disabled']],
  ['legacy',false,false,['disabled']],['legacy',false,false,['disabled']],
 ])
 await date.press('ArrowUp')
 assert.equal((await probes()).callbacks,0,'Normal wheel input should not wake fieldset observers')
 await set({shown:false,legacy:false})
 assert.deepEqual((await probes()).watchers,[],'Unmount must disconnect the observers')
 await set({disabled:true,lead:true})
 assert.equal((await probes()).callbacks,0,'A retired component does not observe the form')
 await set({shown:true})
 assert.equal((await probes()).watchers.length,2)
 assert.equal(await date.getAttribute('aria-disabled'),'true')
 await cdp.detach()
},{hasTouch:true,viewport:{width:680,height:650}})
console.log('PASS: disabled fieldsets align named wheels, focus, model and two native forms; legend updates and contacts retain safety')
