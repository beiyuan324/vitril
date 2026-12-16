import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/input-edges.mjs',async page=>{
 const state=()=>page.evaluate(()=>window.edges.snapshot())
 const set=data=>page.evaluate(data=>window.edges.change(data),data)
 const spin=name=>page.getByRole('spinbutton',{name,exact:true})
 const date=async expected=>{
  const snapshot=await state()
  assert.equal(snapshot.date,expected)
  assert.equal(snapshot.form.when,expected)
 }
 const year=spin('Year'),month=spin('Month'),day=spin('Day')
 await year.press('ArrowUp')
 await date('2025-02-28')
 await month.press('End')
 await date('2025-03-05')
 await year.press('Home')
 await month.press('Home')
 await date('2024-01-20')
 await day.press('End')
 await month.press('0')
 await month.press('2')
 await date('2024-02-29')
 await day.press('0')
 await day.press('9')
 await date('2024-02-09')
 for(let i=0;i<7;i++)await day.press('ArrowUp')
 await date('2024-02-16')
 await set({date:'2024-03-03'})
 await day.press('ArrowUp')
 await date('2024-03-03')
 assert.deepEqual((await state()).rejected,['2024-03-04'])
 await day.press('PageUp')
 await date('2024-03-08')
 assert.equal(await day.getAttribute('aria-invalid'),null)

 for(const flag of ['disabled','readOnly']){
  await set({date:'2024-02-19'})
  const box=await day.boundingBox()
  const move=n=>page.mouse.move(box.x+box.width/2,box.y+box.height/2-42*n,{steps:5})
  await move(0)
  await page.mouse.down()
  await move(1)
  await set({[flag]:true})
  await move(2)
  await page.mouse.up()
  await page.keyboard.press('ArrowUp')
  assert.equal((await state()).date,'2024-02-19',flag+' must interrupt the drag')
  assert.equal((await state()).form.when,flag==='disabled'?undefined:'2024-02-19')
  assert.equal(await day.getAttribute('tabindex'),flag==='disabled'?'-1':'0')
  await set({[flag]:false})
 }
 await set({wide:true,date:'2024-02-29'})
 assert.deepEqual(await year.evaluate(el=>[el.ariaValueMin,el.ariaValueMax,el.ariaValueNow,el.ariaValueText]),['1','9999','2024','2024'])
 await year.press('End')
 await date('9999-02-28')
 await year.press('Home')
 await date('0001-02-28')

 const accept=page.getByRole('checkbox',{name:'Accept'}),locked=page.getByRole('checkbox',{name:'Locked'})
 await accept.press('Space')
 assert.deepEqual((await state()).form,{when:'0001-02-28'})
 await page.keyboard.press('Tab')
 assert(await page.getByRole('button',{name:'After'}).evaluate(el=>document.activeElement===el))
 const target=await page.locator('label').last().boundingBox()
 await page.touchscreen.tap(target.x+target.width/2,target.y+target.height/2)
 assert.equal(await locked.getAttribute('aria-checked'),'true')
 assert.equal(await accept.getAttribute('aria-checked'),'false')
 await page.locator('label').first().tap()
 assert.deepEqual((await state()).form,{when:'0001-02-28',accept:'on'})

 const carousel=page.locator('[aria-roledescription=carousel]')
 const viewport=carousel.locator(':scope > [tabindex="0"]')
 const checkSlide=async (expected,vertical=false,card=expected+1)=>{
  const closest=await viewport.evaluate(async (el,vertical)=>{
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   const center=node=>{
    const box=node.getBoundingClientRect()
    return vertical?box.top+box.height/2:box.left+box.width/2
   }
   const distances=Array.from(el.children,node=>Math.abs(center(node)-center(el)))
   return distances.indexOf(Math.min(...distances))
  },vertical)
  assert.equal(closest,expected,'The rendered slide must match the external value')
  assert.equal((await state()).index,expected)
  assert.equal(await carousel.locator('[aria-checked=true]').getAttribute('aria-label'),'Card '+card)
 }
 await checkSlide(2)
 await set({index:1})
 await checkSlide(1)
 await viewport.press('Home')
 const field=page.getByRole('textbox',{name:'Card 1'})
 await field.focus()
 await field.evaluate(el=>el.setSelectionRange(1,1))
 await page.keyboard.press('ArrowRight')
 assert.equal(await field.evaluate(el=>el.selectionStart),2,'Arrow keys belong to an input in a slide')
 await checkSlide(0)
 await set({orientation:'vertical'})
 await viewport.press('ArrowDown')
 await checkSlide(1,true)
 await viewport.press('End')
 await checkSlide(2,true)
 await set({count:1})
 await checkSlide(0,true)
 for(const name of ['Previous slide','Next slide','Start slide rotation'])assert(await carousel.getByRole('button',{name}).isDisabled())
 // Old pointer coordinates are invalid once the parent changes the
 // controlled page or the card occupying it. No stale write on release.
 const ids=[1,2,3,4],reordered=[1,3,2,4]
 const turns=async expected=>assert.deepEqual((await state()).turns,expected)
 const settle=()=>page.waitForTimeout(150) // include the 70 ms native scroll debounce
 for(const vertical of [false,true]){
  await set({orientation:vertical?'vertical':'horizontal',ids,index:1,clearTurns:true})
  await viewport.scrollIntoViewIfNeeded();await checkSlide(1,vertical)
  const b=await viewport.boundingBox()
  const move=f=>page.mouse.move(b.x+b.width*(vertical?.32:f),b.y+b.height*(vertical?f:.3))
  const begin=async()=>{
   await move(.86);await page.mouse.down();await move(.7);await move(.66)
   assert.equal(await viewport.evaluate(el=>getComputedStyle(el).scrollSnapType),'none')
  }
  const release=async()=>{
   await move(.38);await move(.19);await page.waitForTimeout(115)
   await page.mouse.up();await settle()
  }
  await begin();await set({index:3});await release()
  await checkSlide(3,vertical);await turns([])
  await set({index:1});await checkSlide(1,vertical)
  await begin();await set({ids:reordered});await release()
  await checkSlide(1,vertical,3);await turns([])
  await set({ids});await settle()
  await checkSlide(1,vertical);await turns([])
  await set({acceptTurn:false})
  await begin();await release()
  await checkSlide(1,vertical);await turns([2])
  await set({acceptTurn:true,clearTurns:true})
  await begin();await release()
  await checkSlide(2,vertical);await turns([2])
  await set({clearTurns:true})
  await begin();await set({count:1});await set({ids});await release()
  await checkSlide(0,vertical);await turns([0])
 }
 await set({clearTurns:true})
 const box=await viewport.boundingBox()
 await page.mouse.move(box.x+box.width*.32,box.y+box.height*.86);await page.mouse.down()
 await page.mouse.move(box.x+box.width*.32,box.y+box.height*.60)
 await set({shown:false});await page.mouse.up();await settle();await turns([])
 // Native pans outlive pointercancel, and touchend still targets the
 // original card even if the parent has taken it out of the DOM.
 const session=await page.context().newCDPSession(page)
 for(const vertical of [false,true]){
  await set({shown:true,index:1,ids,orientation:vertical?'vertical':'horizontal',clearTurns:true})
  await viewport.scrollIntoViewIfNeeded();await checkSlide(1,vertical)
  const b=await viewport.boundingBox()
  const point=f=>({x:b.x+b.width*(vertical ? .3 : f),y:b.y+b.height*(vertical ? f : .3),id:1})
  const touch=(type,f)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:f===undefined?[]:[point(f)]})
  const start=async()=>{
   await touch('touchStart',.70);await touch('touchMove',.62);await touch('touchMove',.53)
  }
  const finish=async(cancel=false)=>{
   for(const f of [.44,.33,.22,.10])await touch('touchMove',f)
   await settle()
   await turns([]) // even a mid-pan pause cannot commit
   await touch(cancel?'touchCancel':'touchEnd')
   await page.waitForTimeout(460) // receive the native snap and debounce
  }
  await start();await set({ids:[1,3,4]});await finish()
  await checkSlide(1,vertical,3);await turns([])
  await set({ids});await checkSlide(1,vertical)
  await start();await set({index:0});await finish()
  await checkSlide(0,vertical);await turns([])
  await set({index:1});await checkSlide(1,vertical)
  await start();await finish(true)
  await checkSlide(1,vertical);await turns([])
  await set({acceptTurn:false});await start();await finish()
  await checkSlide(1,vertical);await turns([2])
  await set({acceptTurn:true,clearTurns:true});await start();await finish()
  await checkSlide(2,vertical);await turns([2])
  await set({clearTurns:true});await start();await set({shown:false})
  await touch('touchEnd');await settle();await turns([])
 }
 await session.detach()
},{hasTouch:true})
console.log('PASS: calendar boundaries, leap day, blocked dates, interruptible drags, checkbox submission, controlled slide interruptions, vetoes, native touch cancellation and embedded keyboard input')

await checkComponentPage('scripts/fixtures/form-controls.mjs',async page=>{
 const read=()=>page.evaluate(()=>window.controls.read())
 const set=data=>page.evaluate(data=>window.controls.set(data),data)
 const range=page.getByRole('slider',{name:'Volume'}),sound=page.getByRole('switch',{name:'Sound'})
 const clear=page.getByRole('button',{name:'Clear note'})
 const move=async (el,x)=>{
  const b=await el.boundingBox()
  await page.mouse.move(b.x+b.width*x,b.y+b.height/2)
 }
 const down=async (el,x)=>{await move(el,x);await page.mouse.down()}
 const value=async n=>{
  const {volume,form}=await read()
  assert.equal(volume,n)
  assert.equal(await range.getAttribute('aria-valuenow'),String(n))
  assert.equal(form.volume,String(n))
 }
 for(const flag of ['disabled','readOnly','group']){
  await clear.focus()
  await page.keyboard.down('Space')
  await set({[flag]:true})
  await page.keyboard.up('Space')
  assert.equal((await read()).note,'First',flag+' must cancel a pending clear')
  if(flag==='readOnly')assert.deepEqual(await page.getByRole('textbox').evaluateAll(els=>els.map(el=>el.readOnly)),[true,true])
  await page.getByRole('button',{name:'Before'}).press('Tab')
  assert.equal(await range.evaluate(el=>document.activeElement===el),flag==='readOnly')
  await page.keyboard.press('ArrowUp')
  await down(range,.8);await page.mouse.up()
  await down(sound,.5);await page.mouse.up()
  const snapshot=await read()
  assert.equal(snapshot.volume,50)
  assert.equal(snapshot.sound,false)
  assert.equal(snapshot.form.volume,flag==='readOnly'?'50':undefined)
  assert.equal(snapshot.form.note,flag==='readOnly'?'First':undefined)
  await set({[flag]:false})
  await down(clear,.5)
  await set({[flag]:true});await set({[flag]:false})
  await page.mouse.up()
  assert.equal((await read()).note,'First',flag+' must interrupt a mouse clear after re-enabling')
  await sound.focus()
  await page.keyboard.down('Space')
  await set({[flag]:true});await set({[flag]:false})
  await page.keyboard.up('Space')
  assert.equal((await read()).sound,false,flag+' must interrupt a keyboard toggle after re-enabling')
  await down(range,.5);await move(range,.6)
  const before=(await read()).volume
  assert.ok(before>50)
  await set({[flag]:true})
  await move(range,.85)
  await set({[flag]:false})
  await move(range,.9);await page.mouse.up()
  await value(before)
  await set({volume:50})
  for(const resume of [false,true]){
   await down(sound,.3);await move(sound,.85)
   await set({[flag]:true})
   if(resume)await set({[flag]:false})
   await page.mouse.up()
   assert.equal((await read()).sound,false,flag+' must cancel a pending switch gesture')
   await set({[flag]:false})
  }
 }
 // A cancelled press on the track must undo the initial jump; the next
 // drag and activation must still work after every interrupted gesture.
 const cdp=await page.context().newCDPSession(page)
 const box=await range.boundingBox()
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width*.8,y:box.y+box.height/2,id:1}]})
 await page.waitForFunction(()=>window.controls.read().volume>60)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
 await page.waitForFunction(()=>window.controls.read().volume===50)
 await value(50)
 await down(sound,.25);await move(sound,.85);await page.mouse.up()
 assert.equal((await read()).form.sound,'on')
 await down(sound,.85);await move(sound,.25);await page.mouse.up()
 assert.equal((await read()).form.sound,undefined)
 await page.locator('label').filter({hasText:'Device sound'}).tap()
 assert.equal((await read()).form.sound,'on')
 // Chromium can keep the tapped label :active after forwarding its click.
 // Its later release can clear even a native button's Space press before
 // keyup. Start the independent keyboard action after that touch ends.
 await page.waitForFunction(()=>!document.querySelector('label:active'))
 await sound.press('Space')
 assert.equal((await read()).form.sound,undefined)
 await clear.click()
 assert.equal((await read()).note,'')
 assert(await page.getByRole('textbox',{name:'Note'}).evaluate(el=>el===document.activeElement))

 await set({volume:0,max:10,step:3})
 for(const [key,n] of [['PageUp',3],['End',10],['ArrowLeft',9],['ArrowUp',10],['Home',0],['ArrowDown',0]]){
  await range.press(key);await value(n)
 }
 await set({min:-1,max:1,step:.05})
 await range.press('ArrowLeft');await value(-.05)
 await range.press('PageDown');await value(-.25)
 await set({step:0})
 await range.press('End');await value(1)
 await set({max:.5})
 await value(.5)
},{hasTouch:true})
console.log('PASS: slider endpoints, keyboard steps, disabled groups, interrupted switches and protected input values')
