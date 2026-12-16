import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

// Sample the actual painted borders. The system palette can override the
// authored CSS and a muted solid fill alone may disappear at the minimum.
const failures=[]
for(const colorScheme of ['light','dark']){
 await checkComponentPage('scripts/fixtures/range-side-by-side.mjs',async page=>{
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Page.setFontSizes',{fontSizes:{standard:32,fixed:26}})
  await page.locator('html').evaluate((el,color)=>{el.dataset.theme=color;el.style.colorScheme=color},colorScheme)
  for(const forcedColors of ['none','active']){
   await page.emulateMedia({forcedColors})
   for(const name of ['Mikrofonverstärkungseinstellung','Helligkeit']){
    const range=page.getByRole('slider',{name,exact:true})
    await range.press('Home')
    assert.equal(await range.getAttribute('aria-valuenow'),'0')
    assert(await range.evaluate(el=>el.matches(':focus-visible')))
    const image=await range.locator('xpath=ancestor::section').screenshot({animations:'disabled'})
    const measured=await range.evaluate(async(el,base64)=>{
     const [track,thumb]=el.querySelectorAll(':scope > span')
     const view=el.closest('section').getBoundingClientRect()
     const rect=element=>element.getBoundingClientRect()
     const t=rect(track),b=rect(thumb),a=rect(el)
     const img=new Image();img.src='data:image/png;base64,'+base64;await img.decode()
     const canvas=document.createElement('canvas')
     canvas.width=img.width;canvas.height=img.height
     const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0)
     const scale=img.width/view.width
     const channel=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4
     const lum=(x,y)=>{
      const p=ctx.getImageData(Math.floor(x*scale),Math.floor(y*scale),1,1).data
      return .2126*channel(p[0]/255)+.7152*channel(p[1]/255)+.0722*channel(p[2]/255)+.05
     }
     const base=lum(1,1)
     const peak=(x,start,end)=>{
      let best=1
      for(let y=start;y<=end;y+=.25){
       const n=lum(x-view.left,y-view.top)
       best=Math.max(best,n/base,base/n)
      }
      return +best.toFixed(2)
     }
     return {
      rail:peak(t.left+t.width*.86,t.top-.25,t.top+3),
      thumb:peak(b.left+b.width/2,b.top-.25,b.top+2.5),
      focus:peak(a.left+a.width/2,a.top-7,a.top-3.5),
     }
    },image.toString('base64'))
    console.log(JSON.stringify({name,forcedColors,colorScheme,...measured}))
    if(Object.values(measured).some(ratio=>ratio<3))failures.push({name,forcedColors,colorScheme,...measured})
   }
  }
  await cdp.detach()
 },{viewport:{width:320,height:240},deviceScaleFactor:2,colorScheme,reducedMotion:'reduce'})
}
assert.deepEqual(failures,[],'The visible minimum rail, thumb edge and edit focus must contrast at least 3:1')
console.log('PASS: pixels show readable range rails, thumb edges and edit rings at minimum in both palettes')
