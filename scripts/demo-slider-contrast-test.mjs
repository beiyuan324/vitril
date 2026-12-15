// The CSS profile must leave room for translated labels at enlarged font sizes.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:[...packaged.args,'--disable-webgl']})
 const errors=[]
 for(const [width,size,colorScheme]of [[320,16,'light'],[320,32,'dark'],[393,32,'light'],[1280,32,'dark']]){
  const id=[width,size,colorScheme].join('/')
  const page=await browser.newPage({viewport:{width,height:812},colorScheme,reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:size*13/16}})
  await page.goto(origin+'/demo',{waitUntil:'networkidle'})
  await page.locator('#app[data-vue-ready=true]').waitFor()
  assert.deepEqual(await page.evaluate(()=>[document.documentElement.dataset.theme,document.documentElement.scrollWidth,!!document.createElement('canvas').getContext('webgl2')]),[colorScheme,width,false])
  const range=page.getByRole('slider',{name:'亮度',exact:true})
  const slide=page.getByRole('slider',{name:'滑动确认发送',exact:true})
  for(const forcedColors of ['none','active']){
   await page.emulateMedia({forcedColors})
   for(const key of ['Home','End']){
    await range.press(key)
    const [value,offset]=await range.evaluate((el,edge)=>{
     const thumb=el.querySelectorAll(':scope>span')[1]
     return [el.getAttribute('aria-valuenow'),Math.abs(thumb.getBoundingClientRect()[edge]-el.getBoundingClientRect()[edge])]
    },key==='Home'?'left':'right')
    assert.equal(value,key==='Home'?'0':'100',id+' range value')
    assert(offset<=1,id+' range thumb clipped')
   }
  }
  await page.keyboard.press('Tab')
  await slide.and(page.locator(':focus-visible')).waitFor()
  // Hold each state long enough to test both palettes, even on busy machines.
  const now=Date.now()
  await page.clock.install({time:new Date(now)})
  await page.clock.pauseAt(new Date(now+1000))
  for(const [phase,label,advance]of [['idle','滑动确认发送',0],['pending','正在发送…',90],['success','已发送',720]]){
   if(phase==='pending')await page.keyboard.press('End')
   if(advance)await page.clock.runFor(advance)
   for(const forcedColors of ['none','active']){
    await page.emulateMedia({forcedColors})
    await page.clock.runFor(32)
    const info=await slide.evaluate(el=>{
     const state=el.dataset.state,idle=state==='idle'
     const part=el.querySelector(idle?'[data-glass-slide=label]':'[data-glass-slide=status]')
     const box=(idle?part:el).getBoundingClientRect(),thumb=el.querySelector('[data-glass-slide=thumb]').getBoundingClientRect()
     const range=document.createRange()
     range.selectNodeContents(part)
     const text=range.getBoundingClientRect(),style=getComputedStyle(part)
     const clipped=Math.max(0,box.left-text.left,text.right-box.right,box.top-text.top,text.bottom-box.bottom)
     const overlap=Math.max(0,Math.min(text.right,thumb.right)-Math.max(text.left,thumb.left))
     return {state,label:part.textContent,font:parseFloat(style.fontSize),shown:text.width>0&&parseFloat(style.opacity)>0,clipped,overlap}
    })
    if(info.state!==phase||!info.label.includes(label)||info.font<size*.875||!info.shown||info.clipped>1||info.overlap>1)
     errors.push(id+' '+forcedColors+' '+phase+' '+JSON.stringify(info))
   }
  }
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: normal and high contrast without WebGL, range endpoints and slide labels in all three states at 16/32px')
}finally{await browser?.close();await server.close()}
