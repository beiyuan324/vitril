// Production work after a real close, not detached-node retention. A live
// floating popup needs position reads; don't attribute them to our CSS path.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]||'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args})
 const page=await browser.newPage({viewport:{width:393,height:852},reducedMotion:'reduce'})
 page.setDefaultTimeout(6500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 await page.addInitScript(()=>{
  const target=node=>node.matches('[data-glass-popup],[data-glass-host][aria-haspopup]')
  const read=Element.prototype.getBoundingClientRect
  // Count explicit observe/unobserve calls without retaining detached targets.
  const watching={RO:0,IO:0}
  let counts
  function reset(){counts={rect:0,RO:0,IO:0}}
  reset()
  Element.prototype.getBoundingClientRect=function(){
   if(target(this))counts.rect++
   return read.call(this)
  }
  for(const [name,key] of [['ResizeObserver','RO'],['IntersectionObserver','IO']]){
   const Native=window[name]
   window[name]=class extends Native{
    tracked=new WeakSet()
    count=0
    constructor(cb,...args){
     super((entries,observer)=>{
      counts[key]+=entries.filter(entry=>target(entry.target)).length
      cb.call(observer,entries,observer)
     },...args)
    }
    observe(el,...args){
     const result=super.observe(el,...args)
     if(target(el)&&!this.tracked.has(el)){
      this.tracked.add(el); this.count++; watching[key]++
     }
     return result
    }
    unobserve(el){
     if(this.tracked.delete(el)){this.count--;watching[key]--}
     return super.unobserve(el)
    }
    disconnect(){
     watching[key]-=this.count
     this.tracked=new WeakSet()
     this.count=0
     return super.disconnect()
    }
   }
  }
  window.popupProbe={reset,read:()=>({...counts,watching:{...watching}})}
 })
 await page.goto(origin+'/demo')
 await page.locator('#app[data-vue-ready=true]').waitFor()
 await page.evaluate(()=>document.fonts.ready.then(()=>null))
 const button=name=>page.getByRole('button',{name,exact:true})
 const focus=node=>node.and(page.locator(':focus')).waitFor()
 const key=name=>page.keyboard.press(name)
 const settle=()=>page.evaluate(async()=>{for(let i=0;i<5;i++)await new Promise(requestAnimationFrame)})
 const reset=()=>page.evaluate(()=>window.popupProbe.reset())
 const read=()=>page.evaluate(()=>window.popupProbe.read())
 const resize=async()=>{
  await page.setViewportSize({width:465,height:710})
  await settle()
  await page.setViewportSize({width:393,height:852})
  await settle()
 }
 await button('密度：8').click()
 await page.locator('[data-scene-card="30"]').waitFor()
 const total=await page.locator('[data-glass-host][aria-haspopup]').count()
 assert.ok(total>=4)
 const closed=async()=>{
  assert.equal(await page.locator('[data-glass-popup]').count(),0)
  await page.locator('.stress-scroller').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
  await settle()
  await reset()
  const moved=await page.evaluate(async()=>{
   const box=document.querySelector('.stress-scroller')
   box.scrollTop=0
   const start=scrollY
   for(let i=1;i<=16;i++){
    box.scrollTop=i*13
    scrollTo({top:start-i*6,behavior:'instant'})
    await new Promise(requestAnimationFrame)
   }
   return [box.scrollTop,Math.abs(start-scrollY)]
  })
  assert.ok(moved.every(n=>n>50))
  await resize()
  return read()
 }
 const before=await closed()
 const outer=page.locator('[role=dialog][data-glass-popup]')
 const popover=button('Popover'),inner=button('内层菜单')
 const menu=page.getByRole('menu')
 const select=page.getByRole('combobox',{name:'角色',exact:true})
 const check=async panel=>{
  await panel.waitFor()
  assert(await panel.evaluate(el=>{
   const css=getComputedStyle(el),shadow=getComputedStyle(el.querySelector('[data-glass-card-shadow]'))
   return el.hasAttribute('data-glass-off')&&Number(css.getPropertyValue('--glass-popup-fill'))===.97&&
    css.backdropFilter==='none'&&shadow.opacity==='1'&&shadow.boxShadow!=='none'
  }))
 }
 await reset()
 for(let i=0;i<4;i++){
  await popover.press('Enter')
  await check(outer)
  if(i===0)await resize()
  await inner.press('Enter')
  await check(menu)
  await menu.and(page.locator(':focus-within')).waitFor()
  await key('Escape')
  await menu.waitFor({state:'detached'})
  await focus(inner)
  await key('Escape')
  await outer.waitFor({state:'detached'})
  await focus(popover)
  await select.press('Enter')
  await check(page.getByRole('listbox'))
  await key('ArrowDown')
  await key('Escape')
  await focus(select)
  const trigger=button(i%2?'带子菜单':'下拉菜单')
  await trigger.press('Enter')
  await check(menu)
  await menu.and(page.locator(':focus-within')).waitFor()
  await key('Escape')
  await menu.waitFor({state:'detached'})
  await focus(trigger)
 }
 const active=await read()
 const after=await closed()
 await page.locator('footer a[href="/sponsors"]').press('Enter')
 await page.waitForURL(origin+'/sponsors')
 await page.locator('main h1').first().waitFor()
 await settle()
 await reset()
 await resize()
 const exited=await read()
 console.log(JSON.stringify({total,before,active,after,exited}))
 assert.ok(active.rect>0,'Live positioner must exercise the probe')
 assert.deepEqual(before,{rect:0,RO:0,IO:0,watching:{RO:0,IO:0}})
 assert.deepEqual(after,before)
 assert.deepEqual(exited,before)
 assert.deepEqual(errors,[])
 console.log('PASS: 16 popup sessions, nested Escape, keyboard and focus return, closed 30-card scroll, resize and route exit')
}finally{await browser?.close();await server.close()}
