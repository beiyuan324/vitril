import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

const center=target=>target.evaluate(el=>{
 const r=el.getBoundingClientRect()
 const x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2)
 if(!el.contains(document.elementFromPoint(x,y)))throw Error('The live button must accept input')
 return {x,y}
})

// Show less leaves a fading, inert heading. Press Dismiss while it still
// exists, then release at the same coordinates after the heading is gone.
async function dismissAcrossCollapse(page,pane,cdp,label){
 const live=pane.locator('[data-glass-toast]:not([inert])')
 const [last,next]=await live.evaluateAll(tiles=>tiles.map(tile=>tile.dataset.glassToast))
 await page.waitForFunction(()=>!document.querySelector('.liquid-toast-enter-active,.liquid-toast-move'))
 await pane.getByRole('button',{name:'Show less'}).tap()
 const close=live.getByRole('button',{name:'Dismiss',exact:true})
 await close.evaluate(el=>{
  window.hits=[]
  for(const type of ['pointerdown','pointerup','click'])el.addEventListener(type,()=>{
   if(type==='pointerdown'&&!el.closest('aside').querySelector('.liquid-toast-head[inert]'))window.hits.push('late')
   window.hits.push(type)
  })
 })
 const down=await center(close)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[down]})
 await pane.locator('.liquid-toast-head').waitFor({state:'detached'})
 const up=await center(close)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 assert.ok(Math.hypot(down.x-up.x,down.y-up.y)<=1,label+' Dismiss moved under the finger: '+JSON.stringify({down,up}))
 await pane.getByRole('button',{name:'Show all 5 notifications'}).waitFor()
 assert.deepEqual(await page.evaluate(()=>window.hits),['pointerdown','pointerup','click'])
 assert.equal(await pane.getAttribute('data-listed'),null)
 assert.equal(await live.getAttribute('data-glass-toast'),next)
 await pane.locator('[data-glass-toast="'+last+'"]').waitFor({state:'detached'})
 console.log('PASS: Dismiss across heading retirement keeps five notifications collapsed',label,down,up)
}

await checkComponentPage('scripts/fixtures/toast-compact-bottom.mjs',async page=>{
 const pane=page.getByRole('complementary',{name:'Notifications'})
 const cdp=await page.context().newCDPSession(page)
 await pane.getByRole('button',{name:'Show all 6 notifications'}).tap()
 await pane.getByRole('button',{name:'Show less'}).waitFor()
 await dismissAcrossCollapse(page,pane,cdp,'bottom forced-colors')
},{viewport:{width:320,height:820},hasTouch:true,forcedColors:'active',colorScheme:'dark',reducedMotion:'no-preference'})
