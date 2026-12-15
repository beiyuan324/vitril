// CSS fallback in a browser with an enlarged default font and/or high contrast.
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
 for(const [width,size,colorScheme,path]of [[320,16,'light','/docs/date-reel'],[320,32,'dark','/tr/docs/date-reel'],[320,32,'light','/demo'],[1280,16,'dark','/demo']]){
  const id=[path,width,size,colorScheme].join(' ')
  const page=await browser.newPage({viewport:{width,height:812},colorScheme,reducedMotion:'reduce'})
  page.setDefaultTimeout(5000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:size,fixed:size*13/16}})
  await page.goto(origin+path,{waitUntil:'networkidle'})
  await page.locator('#app[data-vue-ready=true]').waitFor()
  assert.deepEqual(await page.evaluate(()=>[getComputedStyle(document.documentElement).fontSize,document.documentElement.dataset.theme,!!document.createElement('canvas').getContext('webgl2')]),[size+'px',colorScheme,false])
  const group=page.getByRole('group').filter({has:page.getByRole('spinbutton')}).first()
  const wheels=await group.getByRole('spinbutton').all()
  assert(wheels.length>=3,id)
  for(const forcedColors of ['none','active','none']){
   await page.emulateMedia({forcedColors})
   await group.evaluate(el=>el.scrollIntoView({block:'center'}))
   const y=await page.evaluate(()=>scrollY)
   await wheels[0].press('ArrowDown')
   const check=async i=>{
    const state=await wheels[i].evaluate(async el=>{
     await new Promise(requestAnimationFrame)
     const group=el.closest('[role=group]'),marker=group.querySelector('div[aria-hidden=true]')
     const lens=el.lastElementChild.getBoundingClientRect(),band=marker.getBoundingClientRect(),viewport=group.getBoundingClientRect()
     const left=Math.max(lens.left,viewport.left),right=Math.min(lens.right,viewport.right),style=getComputedStyle(marker)
     return {
      focused:el.matches(':focus-visible'),
      visible:lens.width>viewport.width?Math.abs(lens.left+lens.right-viewport.left-viewport.right)<2:left<=lens.left+1&&right>=lens.right-1,
      covers:right>left&&band.left<=left+.5&&band.right>=right-.5,
      aligned:Math.abs(band.top-lens.top)<.5&&Math.abs(band.bottom-lens.bottom)<.5,
      border:parseFloat(style.borderTopWidth)>0&&parseFloat(style.borderBottomWidth)>0,
     }
    })
    if(!state.focused||!state.visible||!state.covers||!state.aligned||state.border!==(forcedColors==='active'))
     errors.push(id+' '+forcedColors+' wheel '+i+' '+JSON.stringify(state))
   }
   await check(0)
   for(let i=1;i<wheels.length;i++){
    await page.keyboard.press('Tab')
    await check(i)
   }
   if(width===320&&size===32)assert(await group.evaluate(el=>el.scrollLeft>0),id+' did not exercise horizontal scrolling')
   if(width===1280)assert(await group.evaluate(el=>el.scrollWidth===el.clientWidth&&el.scrollLeft===0),id+' scrolled without overflow')
   for(let i=wheels.length-2;i>=0;i--){
    await page.keyboard.press('Shift+Tab')
    await check(i)
   }
   assert.equal(await page.evaluate(()=>scrollY),y,id+' moved the outer page')
  }
  if(width===320&&size===32&&path==='/demo'){
   // Mouse focus on a partially exposed wheel must not shift it during a drag.
   const point=await wheels[1].evaluate(el=>{
    const g=el.closest('[role=group]')
    g.scrollLeft+=el.getBoundingClientRect().left-g.getBoundingClientRect().right+28
    const r=el.getBoundingClientRect()
    return {x:r.left+12,y:r.top+r.height/2,left:g.scrollLeft}
   })
   await page.mouse.move(point.x,point.y)
   await page.mouse.down()
   await wheels[1].and(page.locator(':focus')).waitFor()
   await page.mouse.move(point.x,point.y-34,{steps:5})
   await page.mouse.up()
   assert.equal(await group.evaluate(el=>el.scrollLeft),point.left,'pointer drag scrolled sideways')
  }
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: selection band follows focused date columns at 16/32px through high contrast on/off, without WebGL')
}finally{await browser?.close();await server.close()}
