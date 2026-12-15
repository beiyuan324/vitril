// Production CSS profile, Chromium's emulated system palettes. Run after build.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser

// Read the rendered thumb/track and filled/unfilled range, not just the
// authored colors: forced-color adjustment can flatten these to one color.
async function contrastAcross(control){
 const png=await control.screenshot({animations:'disabled'})
 return control.evaluate(async(_el,data)=>{
  const img=new Image()
  img.src='data:image/png;base64,'+data
  await img.decode()
  const canvas=document.createElement('canvas')
  canvas.width=img.width
  canvas.height=img.height
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  ctx.drawImage(img,0,0)
  const luminance=x=>{
   const rgb=ctx.getImageData(Math.floor(img.width*x),Math.floor(img.height/2),1,1).data
   return [0,1,2].reduce((l,i)=>{
    const n=rgb[i]/255
    return l+[.2126,.7152,.0722][i]*(n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
   },.05)
  }
  const a=luminance(.24),b=luminance(.76)
  return Math.max(a,b)/Math.min(a,b)
 },png.toString('base64'))
}

// Forced colors flatten background-only highlights. Follow the active row
// rather than aria-selected: a select retains its value until confirmation.
async function checkRows(page,id){
 const marker=async (row,name)=>{
  await row.and(page.locator('[data-highlighted]')).waitFor()
  const style=await row.evaluate(el=>{
   const s=getComputedStyle(el)
   return [s.outlineStyle,parseFloat(s.outlineWidth),parseFloat(s.outlineOffset)]
  })
  assert.deepEqual(style,['solid',2,-2],id+name+' needs an inset row marker')
 }
 const move=async (first,next,name)=>{
  await marker(first,name)
  await page.keyboard.press('ArrowDown')
  await marker(next,name+' next')
  assert(await first.evaluate(el=>!el.hasAttribute('data-highlighted')&&getComputedStyle(el).outlineStyle==='none'),id+name+' old marker remained')
  await page.keyboard.press('Escape')
  await first.waitFor({state:'hidden'})
 }
 const role=(type,name)=>page.getByRole(type,{name,exact:true})
 await role('combobox','联想搜索').fill(' ')
 await move(page.getByRole('option',{name:/Ada Lovelace/}),page.getByRole('option',{name:/Grace Hopper/}),'search')
 await role('combobox','角色').press('Enter')
 await role('option','Editor').waitFor()
 await page.keyboard.press('Home')
 await move(role('option','Editor'),role('option','Admin'),'select')
 await role('button','带子菜单').press('Enter')
 const rename=page.getByRole('menuitem',{name:/Rename/})
 await rename.waitFor()
 await page.keyboard.press('Home')
 await move(rename,page.getByRole('menuitemcheckbox',{name:/Notifications/}),'menu')
}

try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[]
 for(const colorScheme of ['light','dark'])for(const width of [320,1280]){
  const id=colorScheme+' '+width+': '
  const page=await browser.newPage({viewport:{width,height:760},deviceScaleFactor:1,colorScheme,forcedColors:'none',reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const go=async path=>{
   await page.goto(origin+path,{waitUntil:'networkidle'})
   await page.locator('#app[data-vue-ready=true]').waitFor()
   await page.evaluate(()=>document.fonts.ready)
   assert.equal(await page.locator('html').getAttribute('data-theme'),colorScheme)
  }
  const focus=async(target,name,host=false)=>{
   await target.press('Shift+Tab')
   await page.keyboard.press('Tab')
   await assertFocus(target,name,host)
  }
  const assertFocus=async(target,name,host)=>{
   const result=await target.evaluate((el,outer)=>{
    const s=getComputedStyle(outer?el.parentElement:el)
    return [el.matches(':focus-visible'),s.outlineStyle,parseFloat(s.outlineWidth)]
   },host)
   assert.deepEqual(result,[true,'solid',2],id+name+' has no keyboard outline: '+result.join(' '))
  }
  await go('/demo')
  const sw=page.getByRole('switch',{name:'在线',exact:true})
  const box=page.getByRole('checkbox',{name:'通知',exact:true})
  const range=page.getByRole('slider',{name:'亮度',exact:true})
  const save=page.getByRole('button',{name:'Save',exact:true})
  const toggles=page.getByRole('radiogroup',{name:'View'})
  const current=toggles.getByRole('radio',{checked:true})
  const size=()=>page.locator('main [role=switch], main [role=slider], main [role=checkbox], main [role=radio]').evaluateAll(nodes=>nodes.map(n=>[n.offsetWidth,n.offsetHeight]))
  const normal=await size()
  await save.press('Shift+Tab')
  await page.keyboard.press('Tab')
  assert(await save.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).boxShadow!=='none'),id+'normal Save ring')
  await page.emulateMedia({forcedColors:'active'})
  assert(await page.evaluate(()=>matchMedia('(forced-colors:active)').matches))
  assert.deepEqual(await size(),normal,id+'control size changed')
  await assertFocus(save,'Save')
  await focus(current,'radio')
  const previous=await current.innerText()
  await page.keyboard.press('ArrowRight')
  await assertFocus(current,'changed radio')
  assert.notEqual(await current.innerText(),previous)
  const marker=current.locator('[data-glass-highlight]')
  assert(await marker.evaluate(el=>{
   const s=getComputedStyle(el)
   return s.outlineStyle==='solid'&&parseFloat(s.outlineWidth)>=2&&parseFloat(s.outlineOffset)<0
  }),id+'selected radio needs a marker distinct from its outside focus ring')
  await focus(sw,'switch')
  for(const on of [false,true]){
   if(await sw.getAttribute('aria-checked')!==String(on))await sw.press('Space')
   assert.equal(await sw.getAttribute('aria-checked'),String(on))
   const contrast=await contrastAcross(sw)
   assert(contrast>=3,id+'switch '+on+' thumb contrast '+contrast)
   assert.equal(await sw.evaluate(el=>{
    const knob=el.querySelectorAll(':scope>span')[1].getBoundingClientRect(),r=el.getBoundingClientRect()
    return knob.left+knob.width/2>r.left+r.width/2
   }),on)
  }
  await page.keyboard.press('Tab')
  await assertFocus(box,'checkbox')
  await box.press('Space')
  assert.equal(await box.getAttribute('aria-checked'),'false')
  await page.keyboard.press('Tab')
  assert(await box.evaluate(el=>parseFloat(getComputedStyle(el).borderTopWidth)>0),id+'unchecked box disappears after tabbing away')
  await assertFocus(range,'range')
  const contrast=await contrastAcross(range)
  assert(contrast>=3,id+'range contrast '+contrast)
  assert(await range.evaluate(el=>parseFloat(getComputedStyle(el.querySelectorAll(':scope>span')[1]).borderTopWidth)>=2),id+'missing range thumb')
  const before=Number(await range.getAttribute('aria-valuenow'))
  await page.keyboard.press('ArrowRight')
  assert.equal(Number(await range.getAttribute('aria-valuenow')),before+1)
  await page.keyboard.press('Tab')
  const slide=page.getByRole('slider',{name:'滑动确认发送'})
  await assertFocus(slide,'slide')
  for(const part of ['track','disc']){
   assert(await slide.locator('[data-glass-slide='+part+']').evaluate(el=>getComputedStyle(el).outlineStyle==='solid'),id+'slide '+part)
  }
  await page.keyboard.press('Tab')
  await assertFocus(page.getByRole('textbox',{name:'项目标题'}),'text field',true)
  await focus(page.locator('button[role=combobox]').first(),'select')
  await focus(page.getByRole('spinbutton').first(),'date wheel')
  await checkRows(page,id)
  await go(colorScheme==='dark'?'/tr/docs/button':'/docs/button')
  const tabs=page.locator('main [role=tablist]').first()
  const selected=tabs.getByRole('tab',{selected:true})
  const underlined=el=>getComputedStyle(el).textDecorationLine.includes('underline')
  await focus(selected,'preview')
  assert(await selected.evaluate(underlined))
  await page.keyboard.press('End')
  await assertFocus(selected,'code')
  assert(await selected.evaluate(underlined))
  assert(!await tabs.getByRole('tab',{selected:false}).evaluate(underlined))
  await page.emulateMedia({forcedColors:'none'})
  assert(!await selected.evaluate(underlined),id+'forced marker leaked into normal mode')
  assert(await selected.evaluate(el=>getComputedStyle(el).boxShadow!=='none'),id+'normal code ring')
  await page.close()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: forced colors, 320/1280 light/dark: keyboard focus, selected markers, rendered switch and slider contrast, active result rows, form and docs navigation')
}finally{await browser?.close();await server.close()}
