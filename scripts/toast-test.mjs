import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const port=4396,origin='http://127.0.0.1:'+port
const server=await preview({configFile:false,logLevel:'error',preview:{host:'127.0.0.1',port,strictPort:true}})
let browser

async function checkSurface(panel){
 const sample=await panel.evaluate(el=>{
  const css=getComputedStyle(el),box=el.getBoundingClientRect()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.fillStyle=css.backgroundColor;ctx.fillRect(0,0,1,1)
  const alpha=ctx.getImageData(0,0,1,1).data[3]/255
  const lightness=()=>{
   const rgb=[...ctx.getImageData(0,0,1,1).data].slice(0,3).map(c=>c/255)
   return rgb.reduce((sum,v,i)=>sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4),0)
  }
  const contrast=['white','black'].map(backdrop=>{
   ctx.fillStyle=backdrop;ctx.fillRect(0,0,1,1)
   ctx.fillStyle=css.backgroundColor;ctx.fillRect(0,0,1,1)
   const background=lightness()
   ctx.fillStyle=css.color;ctx.fillRect(0,0,1,1)
   const foreground=lightness()
   return (Math.max(foreground,background)+.05)/(Math.min(foreground,background)+.05)
  })
  return {alpha,ratio:Math.min(...contrast),width:box.width,overflow:el.scrollWidth-el.clientWidth}
 })
 assert.ok(sample.ratio>=4.5 && sample.alpha>=.95,'Text should stay readable over the underlying page: '+JSON.stringify(sample))
 assert.ok(sample.width>0 && sample.overflow<=1,'Notification content must fit the card')
}
async function checkBounds(pane){
 const inset=await pane.evaluate(el=>{
  const r=el.getBoundingClientRect()
  return Math.min(r.left,r.top,innerHeight-r.bottom,innerWidth-r.right)
 })
 assert.ok(inset>=15,'Expanded notification stack must keep its 16px viewport inset, got '+inset)
}
async function checkPage(width,height,colorScheme,reducedMotion){
 const mobile=width<1000
 const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,colorScheme,reducedMotion})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(12000)
 try{
  await page.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready="true"]').waitFor()
  await page.evaluate(()=>document.fonts.ready.then(()=>null))
  const button=name=>page.getByRole('button',{name,exact:true})
  const push=button('显示三条通知')
  const pane=page.getByRole('complementary',{name:'Notifications'})
  const tiles=pane.locator('[data-glass-toast]:not([inert])')
  const newest=tiles.first()
  const less=pane.getByRole('button',{name:'Show less',exact:true})
  const clear=pane.getByRole('button',{name:'Clear',exact:true})
  const focus=locator=>locator.and(page.locator(':focus')).waitFor({timeout:3500})
  const key=key=>page.keyboard.press(key)
  const show=async()=>{
   await push.press('Enter')
   await button('Show all 3 notifications').waitFor()
   await focus(push) // Announcing a batch must not move focus.
  }
  await show()
  if(!mobile){
   await key('F6');await focus(newest)
   await key('Shift+Tab');await focus(clear)
   await key('Shift+Tab');await focus(less)
   await key('Tab');await focus(clear)
   await key('Tab');await focus(newest)
   await key('F6');await focus(push)
   await key('F6');await focus(newest)
   await key('Escape')
   await newest.getByText('Upload needs attention',{exact:true}).waitFor()
   await focus(newest)
   await less.press('Enter')
   await focus(button('Show all 2 notifications'))
   await key('Enter');await focus(less)
   await clear.press('Enter');await focus(push)
   await pane.waitFor({state:'hidden'})

   // A temporary visit to the stack should leave the dialog and its trap
   // intact. Escape in a notification must not close the underlying dialog.
   await show()
   const modalButton=button('打开对话框')
   await modalButton.press('Enter')
   const picker=page.getByRole('combobox',{name:'对话框内角色'})
   await focus(picker)
   await key('F6');await focus(newest)
   await key('Escape');await newest.getByText('Upload needs attention',{exact:true}).waitFor()
   await focus(newest)
   await key('F6');await focus(picker)
   await key('Escape');await focus(modalButton)
   await key('F6');await focus(newest)
   await key('Escape');await newest.getByText('Background sync',{exact:true}).waitFor()
   await focus(newest);await key('Escape')
   await pane.waitFor({state:'hidden'});await focus(modalButton)
   // Once the user tabs or clicks elsewhere, expiry must never send
   // focus back to the original trigger or a disappearing notification.
   await show()
   await key('F6');await focus(newest)
   const title=page.getByRole('textbox',{name:'项目标题'})
   await title.focus()
   await pane.waitFor({state:'hidden',timeout:8000})
   await focus(title)
  }else{
   if(width===568)await push.press('Enter')
   await button(width===568?'Show all 6 notifications':'Show all 3 notifications').tap()
   await less.waitFor()
   await checkBounds(pane)
   await checkSurface(pane.locator('.liquid-toast-head'))
   await checkSurface(newest)
   if(width===320){
    // Emulate losing usable height to a software keyboard; no device claim.
    await page.setViewportSize({width,height:300})
    await checkBounds(pane)
    await push.focus()
    await key('F6');await focus(newest)
    for(let i=0;i<5;i++)await key('Tab')
    await focus(tiles.last())
    await key('F6');await focus(push)
    const title=page.getByRole('textbox',{name:'项目标题'})
    await title.focus()
    await clear.tap()
    await pane.waitFor({state:'hidden'})
    assert.equal(await title.evaluate(el=>el===document.activeElement),false,'Touch Clear must not refocus the previous text field')
   }else{
    // Scroll via a real touch sequence over the tiled stack, not by
    // scrolling the underlying demo page to make a locator pass.
    const list=pane.locator('[data-toast-list]')
    const box=await list.boundingBox()
    const pageY=await page.evaluate(()=>scrollY)
    const session=await page.context().newCDPSession(page)
    const move=(type,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:y===null?[]:[{x:box.x+40,y}]})
    await move('touchStart',box.y+box.height-12)
    for(let i=1;i<=8;i++)await move('touchMove',box.y+box.height-12-(box.height-24)*i/8)
    await move('touchEnd',null);await session.detach()
    await page.waitForFunction(()=>document.querySelector('[data-toast-list]')?.scrollTop>0)
    await tiles.last().scrollIntoViewIfNeeded()
    const lastId=await tiles.last().getAttribute('data-glass-toast')
    await tiles.last().getByRole('button',{name:'Dismiss'}).tap()
    await pane.locator('[data-glass-toast="'+lastId+'"]').waitFor({state:'detached'})
    assert.equal(await page.evaluate(()=>scrollY),pageY)
    await less.tap();await button('Show all 5 notifications').tap()
    await clear.tap();await pane.waitFor({state:'hidden'})
   }
  }
  assert.deepEqual(errors,[])
  console.log('PASS: /demo notifications at',width+'×'+height,colorScheme,reducedMotion)
 }finally{await page.close()}
}

try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 await checkPage(1280,850,'dark','no-preference')
 await checkPage(320,748,'light','reduce')
 await checkPage(568,240,'dark','reduce')
}finally{
 await browser?.close()
 await server.close()
}
