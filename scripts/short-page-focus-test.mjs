// Narrow production pages. The 2x cases model desktop zoom reflow with
// half-size CSS viewports, not font scaling or a physical phone.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const [w,h,scale,colorScheme]of [[568,240,1,'light'],[568,240,1,'dark'],[1280,800,2,'light'],[1136,480,2,'dark'],[568,240,2,'light']]){
  const id=[w,h,scale,colorScheme].join('/')+' '
  const page=await browser.newPage({viewport:{width:w/scale,height:h/scale},deviceScaleFactor:scale,colorScheme,reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  await page.goto(origin+(colorScheme==='dark'?'/tr':'')+'/docs/dialog',{waitUntil:'networkidle'})
  await page.locator('#app[data-vue-ready=true]').waitFor()
  assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio,document.documentElement.scrollWidth]),[w/scale,h/scale,scale,w/scale])
  const visible=async(target,label)=>{
   await target.and(page.locator(':focus-visible')).waitFor()
   const clipped=await target.evaluate(async el=>{
    const check=()=>{
     const r=el.getBoundingClientRect(),x=r.left+r.width/2,v=visualViewport
     return r.left>=v.offsetLeft-1&&r.right<=v.offsetLeft+v.width+1&&r.top>=v.offsetTop-1&&r.bottom<=v.offsetTop+v.height+1
      &&[r.top+2,r.top+r.height/2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(x,y)))
    }
    if(!check()){
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
     if(!check()){
      const r=el.getBoundingClientRect(),v=visualViewport
      return [r.left-v.offsetLeft,r.top-v.offsetTop,r.right-v.offsetLeft,r.bottom-v.offsetTop]
     }
    }
   })
   if(clipped)errors.push(id+label+' focus clipped at '+clipped.join(','))
  }
  await page.evaluate(()=>scrollTo(0,180))
  const trigger=page.locator('header.site-frame button[aria-haspopup=dialog]')
  await trigger.press('Enter')
  const drawer=page.getByRole('dialog')
  const close=drawer.getByRole('button')
  const links=drawer.getByRole('link')
  await visible(close,'drawer open')
  const y=await page.evaluate(()=>scrollY)
  await page.keyboard.press('Shift+Tab')
  await visible(links.last(),'reverse wrap')
  await page.keyboard.press('Tab')
  await visible(close,'forward wrap')
  for(const link of await links.all()){
   await page.keyboard.press('Tab')
   await visible(link,'drawer link')
  }
  await page.keyboard.press('Tab')
  await visible(close,'last to close')
  assert.equal(await page.evaluate(()=>scrollY),y,id+'drawer moved the background')
  await page.keyboard.press('Escape')
  await drawer.waitFor({state:'hidden'})
  await visible(trigger,'menu return')

  for(const [name,first,next]of [['Share album','Not Now','Copy Link'],['Empty Trash','Cancel','Don’t ask again'],['Close Draft','Cancel','Save']]){
   const open=page.getByRole('button',{name,exact:true}).first()
   // Start with a visible trigger, as on a short landscape display.
   await open.evaluate(el=>scrollBy(0,el.getBoundingClientRect().top-(innerHeight-el.offsetHeight)/2))
   await open.press('Enter')
   const dialog=page.getByRole(name==='Share album'?'dialog':'alertdialog')
   const action=dialog.getByRole('button',{name:first,exact:true})
   await visible(action,name+' initial action')
   await page.keyboard.press('Tab')
   await visible(dialog.getByRole(name==='Empty Trash'?'checkbox':'button',{name:next,exact:true}),name+' next action')
   await page.keyboard.press('Escape')
   await dialog.waitFor({state:'hidden'})
   await visible(open,name+' trigger return')
  }
  if(h/scale===120){
   await page.goto(origin+'/demo',{waitUntil:'networkidle'})
   await page.getByRole('navigation',{name:'演示章节'}).getByRole('link',{name:'浮层和内容'}).press('Enter')
   for(const name of ['下拉菜单','带子菜单','Popover','打开对话框','外观']){
    await page.keyboard.press('Tab')
    await visible(page.locator('#layers').getByRole('button',{name}).first(),'chapter '+name)
   }

   for(let i=0;i<2;i++)await page.keyboard.press('Shift+Tab')
   const popover=page.locator('#layers').getByRole('button',{name:'Popover'}).first()
   await visible(popover,'popover trigger')
   const baseline=await page.evaluate(()=>scrollY)
   await page.keyboard.press('Enter')
   const panel=page.getByRole('dialog')
   const menu=panel.getByRole('button',{name:'内层菜单'})
   const dismiss=panel.getByRole('button',{name:'关闭'})
   await visible(menu,'popover first action')
   await page.keyboard.press('Enter')
   const nested=page.getByRole('menu')
   await nested.waitFor()
   await page.keyboard.press('End')
   await page.keyboard.press('Escape')
   await nested.waitFor({state:'hidden'})
   await visible(menu,'nested menu Esc return')
   assert.equal(await page.evaluate(()=>scrollY),baseline,'nested menu scrolled the page')
   for(const key of ['Tab','Shift+Tab']){
    await page.keyboard.press(key)
    await visible(dismiss,'popover close action')
    await page.keyboard.press(key)
    await visible(menu,'popover '+key+' wrap')
    assert.equal(await page.evaluate(()=>scrollY),baseline,'popover scrolled the page')
   }
   await page.keyboard.press('Escape')
   await panel.waitFor({state:'hidden'})
   await visible(popover,'popover return')
   assert.equal(await page.evaluate(()=>scrollY),baseline,'popover Escape scrolled the page')
  }
  if(scale===1){
   // Exercise Chromium's actual visual viewport zoom without changing the layout.
   const cdp=await page.context().newCDPSession(page)
   await page.evaluate(()=>scrollTo(0,0))
   await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:2})
   const board=page.getByRole('button',{name:'Spring launch',exact:true}).first()
   await board.press('Enter')
   const field=page.getByRole('textbox',{name:'Board name'})
   await field.and(page.locator(':focus-visible')).waitFor()
   // This field is wider than the visual viewport. Keep its text origin
   // reachable and the initial selection intact rather than shrinking it.
   await page.waitForFunction(()=>{
    const el=document.activeElement,v=visualViewport
    if(!(el instanceof HTMLInputElement))return false
    const r=el.getBoundingClientRect()
    return r.left>=v.offsetLeft-1&&r.left<v.offsetLeft+v.width/2&&el.selectionStart===0&&el.selectionEnd===el.value.length
   })
   const y=await page.evaluate(()=>scrollY)
   await page.keyboard.press('Tab')
   await page.keyboard.press('Tab')
   await visible(page.getByRole('dialog').getByRole('button',{name:'Save',exact:true}),'pinch rename save')
   await page.keyboard.press('Escape')
   await field.waitFor({state:'hidden'})
   await visible(board,'pinch rename return')
   assert.equal(await page.evaluate(()=>scrollY),y,'rename dialog scrolled the page')
   await cdp.send('Emulation.resetPageScaleFactor')
   await page.goto(origin+'/demo',{waitUntil:'networkidle'})
   await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:2})
   assert.deepEqual(await page.evaluate(()=>[innerWidth,innerHeight,visualViewport.width,visualViewport.height,visualViewport.scale]),[568,240,284,120,2])
   const open=page.getByRole('button',{name:'打开对话框'})
   await open.press('Shift+Tab')
   await page.keyboard.press('Tab')
   await visible(open,'pinch trigger')
   const start=await page.evaluate(()=>scrollY)
   await page.keyboard.press('Enter')
   const modal=page.getByRole('dialog',{name:'复杂弹层'})
   await visible(modal.getByRole('combobox',{name:'对话框内角色'}),'pinch select')
   for(const name of ['保存','取消']){
    await page.keyboard.press('Tab')
    await visible(modal.getByRole('button',{name,exact:true}),'pinch '+name)
   }
   await page.keyboard.press('Escape')
   await modal.waitFor({state:'hidden'})
   await visible(open,'pinch return')
   assert.equal(await page.evaluate(()=>scrollY),start,'pinch dialog scrolled the page')
  }
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: short EN/TR drawer focus wraps, album share, alerts and 2x demo dialog focus stay visible')
}finally{await browser?.close();await server.close()}
