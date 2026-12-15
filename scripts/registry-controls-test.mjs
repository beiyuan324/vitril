// Exercise each /r/ entry alone with Tailwind 4, without the site's theme.
// Pass a second production directory to compare the existing site pixel for pixel.
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { build, preview } from 'vite'
import vue from '@vitejs/plugin-vue'
import jsx from '@vitejs/plugin-vue-jsx'
import tailwind from '@tailwindcss/vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const [outDir='dist',baseline]=process.argv.slice(2)
const controls=[
 {slug:'switch',file:'controls/GlassSwitch.vue',role:'switch',name:'Notifications',initial:false},
 {slug:'slider',file:'controls/GlassRangeSlider.vue',role:'slider',name:'Volume',initial:50},
 {slug:'input',file:'GlassInput.vue',role:'textbox',name:'Website',initial:''},
]
await mkdir('.visual',{recursive:true})
async function consumer({slug,file,initial}){
 const pkg=JSON.parse(await readFile(resolve(outDir,'r/'+slug+'.json'),'utf8'))
 const root=await mkdtemp(resolve('.visual/'+slug+'-registry-'))
 for(const item of pkg.files){
  assert.match(item.target,/^~\/src\/components\/liquid-glass\/(?:[\w-]+\/)*[\w-]+\.(?:ts|tsx|vue)$/)
  const dest=resolve(root,item.target.slice(2))
  await mkdir(dirname(dest),{recursive:true})
  await writeFile(dest,item.content)
 }
 const entry=resolve(root,'src/main.js')
 await writeFile(entry,`import { createApp, h, ref } from 'vue'
import Control from './components/liquid-glass/${file}'
import '../theme.css'
const value=ref(${JSON.stringify(initial)})
const input=${slug==='input'}
const options=input?{'aria-label':'Website',placeholder:'your-site'}:{}
const slots=input?{start:()=>'https://',end:()=>'.com'}:{}
createApp({render:()=>h(Control,{...options,modelValue:value.value,'onUpdate:modelValue':next=>value.value=next},slots)}).mount('#fixture')`)
 await writeFile(resolve(root,'theme.css'),'@import "tailwindcss" source(none);\n@source "./src";\n#fixture{padding:16px}\n')
 const bundle=await build({root,configFile:false,publicDir:false,plugins:[vue(),jsx(),tailwind()],logLevel:'error',
  define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{write:false,lib:{entry,name:'ControlFixture',formats:['iife']}}})
 return [bundle].flat().flatMap(b=>b.output)
}
const bundles=new Map()
for(const c of controls)bundles.set(c.slug,await consumer(c))
const errors=[],missing=[]
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
async function open(c,scheme,origin){
 const page=await browser.newPage({viewport:{width:390,height:760},deviceScaleFactor:1,reducedMotion:'reduce',colorScheme:scheme})
 page.setDefaultTimeout(7000)
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>origin&&r.request().url().startsWith(origin+'/')?r.continue():r.abort())
 if(origin){
  await page.goto(origin+'/docs/'+c.slug,{waitUntil:'networkidle'})
  await page.locator('#app[data-vue-ready=true]').waitFor()
  await page.evaluate(()=>document.fonts.ready)
 }else{
  await page.setContent('<!doctype html><body style="background:'+(scheme==='dark'?'#131416':'#fff')+'"><div id="fixture"></div></body>')
  const files=bundles.get(c.slug)
  for(const f of files)if(f.type==='asset'&&f.fileName.endsWith('.css'))await page.addStyleTag({content:f.source})
  await page.addScriptTag({content:files.find(f=>f.type==='chunk').code})
  assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--muted')),'')
 }
 return page
}
async function sample(control,ink=false){
 const png=await control.screenshot({animations:'disabled'})
 const values=await control.evaluate(async(_,[data,ink])=>{
  const img=new Image()
  img.src='data:image/png;base64,'+data
  await img.decode()
  const canvas=document.createElement('canvas')
  canvas.width=img.width;canvas.height=img.height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(img,0,0)
  const rgb=ctx.getImageData(0,0,img.width,img.height).data
  function luminance(offset){
   return [.2126,.7152,.0722].reduce((sum,w,i)=>{
    const n=rgb[offset+i]/255
    return sum+w*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
   },.05)
  }
  const ratio=(a,b)=>Math.max(a,b)/Math.min(a,b)
  if(ink){
   let low=Infinity,high=0
   for(let i=0;i<rgb.length;i+=4){
    const v=luminance(i)
    low=Math.min(low,v);high=Math.max(high,v)
   }
   return {ink:ratio(low,high)}
  }
  const center=x=>luminance((Math.floor(x*img.width)+Math.floor(img.height/2)*img.width)*4)
  return {across:ratio(center(.2),center(.8)),empty:ratio(center(.8),luminance(0)),
   filled:ratio(center(.2),luminance(0)),thumbLeft:ratio(center(.5),center(.2)),thumbRight:ratio(center(.5),center(.8))}
 },[png.toString('base64'),ink])
 return {png,...values}
}
async function drag(page,control,from,to){
 const {x,y,width,height}=await control.boundingBox()
 await page.mouse.move(x+width*from,y+height/2)
 await page.mouse.down()
 await page.mouse.move(x+width*to,y+height/2,{steps:6})
 await page.mouse.up()
}
const ring=el=>el.evaluate(node=>{
 const s=getComputedStyle(node)
 return s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2&&s.outlineColor!=='transparent'
})
async function check(page,c,id,forced,plain){
 const control=page.getByRole(c.role,{name:c.name,exact:true}).first()
 await control.waitFor()
 const size=()=>control.evaluate(el=>[el.offsetWidth,el.offsetHeight])
 const before=await size()
 await page.emulateMedia({forcedColors:forced?'active':'none'})
 assert.deepEqual(await size(),before,id+' dimensions changed')
 if(c.slug==='input'){
  const host=control.locator('..')
  const clear=host.getByRole('button',{name:'Clear',exact:true})
  await control.blur()
  const png=await host.screenshot({animations:'disabled'})
  const hint=await sample(control,true)
  await control.fill('example')
  await control.press('Tab')
  assert.ok(await ring(clear)&&!await ring(host),id+' clear ring')
  const text=await sample(control,true),icon=await sample(clear.locator('svg'),true)
  console.log(id,'hint/text/clear pixel spans',...[hint,text,icon].map(x=>x.ink.toFixed(2)))
  if(!forced)assert.ok(hint.ink>=4.5,id+' placeholder contrast')
  assert.ok(text.ink>=4.5&&icon.ink>=3,id+' visible input text and clear icon')
  await page.keyboard.press('Enter')
  assert.equal(await control.inputValue(),'')
  assert.ok(await ring(host)&&await control.evaluate(el=>document.activeElement===el),id+' focus return')
  await control.fill('second');await clear.click()
  assert.equal(await control.inputValue(),'')
  assert.equal(await control.evaluate(el=>document.activeElement===el),true)
  await control.blur()
  return [png]
 }
 const sw=c.slug==='switch'
 const state=()=>control.getAttribute(sw?'aria-checked':'aria-valuenow')
 assert.equal(await state(),sw?'false':'50')
 await control.blur()
 const initial=await sample(control)
 console.log(id,'inactive/background',initial.empty.toFixed(2),'across',initial.across.toFixed(2))
 if(plain&&!forced){
  const boundaries=[initial.empty]
  if(sw)boundaries.push(initial.across)
  else{
   // The white thumb covers the seam, so also check each actual boundary.
   assert.ok(await control.evaluate(el=>{
    const track=el.children[0].getBoundingClientRect(),thumb=el.children[1].getBoundingClientRect()
    const seam=el.children[0].firstElementChild.getBoundingClientRect().right
    return thumb.left<seam&&thumb.right>seam&&thumb.top<=track.top&&thumb.bottom>=track.bottom
   }),id+' thumb must span the fill boundary')
   boundaries.push(initial.filled,initial.thumbLeft,initial.thumbRight)
   console.log(id,'fill/background, thumb/fill, thumb/empty',...boundaries.slice(1).map(x=>x.toFixed(2)))
  }
  if(Math.min(...boundaries)<3)missing.push(id)
 }
 if(forced)assert.ok(initial.across>=3,id+' system palette')
 if(sw){
  await control.press('Space')
  assert.equal(await state(),'true');assert.ok(await ring(control),id+' focus')
  await control.blur()
  const on=await sample(control)
  assert.ok(on.across>=3,id+' on thumb')
  await control.click();assert.equal(await state(),'false')
  await drag(page,control,.25,.82);assert.equal(await state(),'true')
  await control.press('Space');assert.equal(await state(),'false')
  return [initial.png,on.png]
 }
 for(const [key,value] of [['Home',0],['ArrowRight',1],['End',100],['Home',0]]){
  await control.press(key);assert.equal(Number(await state()),value,id+' '+key)
 }
 assert.ok(await ring(control),id+' focus')
 await drag(page,control,.8,.25)
 assert.ok(Math.abs(Number(await state())-25)<=1,id+' pointer drag: '+await state())
 await control.press('Home')
 for(let i=0;i<5;i++)await control.press('PageUp')
 assert.equal(await state(),'50')
 return [initial.png]
}
async function run(dir){
 const server=dir&&await preview({configFile:false,logLevel:'error',build:{outDir:dir},preview:{host:'127.0.0.1',port:0}})
 const origin=server&&'http://127.0.0.1:'+server.httpServer.address().port
 const images=[]
 try{
  for(const scheme of ['light','dark'])for(const c of controls){
   const page=await open(c,scheme,origin)
   try{
    for(const forced of [false,true]){
     const id=[dir?'site':'standalone',c.slug,scheme,forced?'forced':'regular'].join(' ')
     images.push(...await check(page,c,id,forced,!dir))
    }
   }finally{await page.close()}
  }
  return images
 }finally{await server?.close()}
}
try{
 await run()
 const current=await run(outDir)
 if(baseline){
  const before=await run(baseline)
  assert.equal(before.length,current.length)
  for(const [i,img] of before.entries())assert.ok(img.equals(current[i]),'Site pixels changed at image '+i)
  console.log('PASS:',before.length,'production component crops are byte-identical')
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(missing,[],'Inactive tracks must remain visible without theme tokens')
 console.log('PASS: isolated and production switch, slider and input mouse, keyboard, palette and focus')
}finally{await browser.close()}
