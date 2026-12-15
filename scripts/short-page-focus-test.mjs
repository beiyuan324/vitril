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
 for(const [w,h,scale,colorScheme]of [[568,240,1,'light'],[568,240,1,'dark'],[1280,800,2,'light'],[1136,480,2,'dark']]){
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
     const r=el.getBoundingClientRect(),x=r.left+r.width/2
     return r.left>=0&&r.right<=innerWidth&&[r.top+2,r.top+r.height/2,r.bottom-2].every(y=>el.contains(document.elementFromPoint(x,y)))
    }
    if(!check()){
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
     if(!check())return [el.getBoundingClientRect().top,el.getBoundingClientRect().bottom]
    }
   })
   if(clipped)errors.push(id+label+' focus clipped at '+clipped.join('..'))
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
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: short EN/TR drawer focus wraps in both directions without scrolling the page')
}finally{await browser?.close();await server.close()}
