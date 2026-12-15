// Tailwind's outline-none suppresses outline style even if a focus utility
// restores its width. Exercise actual keyboard focus, including clipped rows.
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const server=await preview({configFile:false,build:{outDir:process.argv[2]??'dist'},preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
 const errors=[], failures=[]
 for(const colorScheme of ['light','dark'])for(const width of [320,1280]){
  const page=await browser.newPage({viewport:{width,height:760},colorScheme,reducedMotion:'reduce'})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort())
  const visit=async (path,run)=>{
   await page.goto(origin+path,{waitUntil:'networkidle'})
   await page.locator('#app[data-vue-ready=true]').waitFor()
   await page.evaluate(()=>document.fonts.ready.then(()=>null))
   for(const forcedColors of ['none','active']){
    await page.emulateMedia({colorScheme,forcedColors})
    const check=async (target,name,inset=false)=>{
     const id=[width,colorScheme,forcedColors,name].join(' ')
     await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
     const [visible,style,thickness,offset]=await target.evaluate(el=>{
      const s=getComputedStyle(el)
      return [el.matches(':focus-visible')&&el.checkVisibility({visibilityProperty:true,opacityProperty:true}),s.outlineStyle,parseFloat(s.outlineWidth),parseFloat(s.outlineOffset)]
     })
     if(!visible||style!=='solid'||thickness<2||(inset&&offset>-thickness)) failures.push({id,visible,style,thickness,offset})
    }
    await run(check)
   }
  }
  await visit('/demo',async check=>{
   const list=page.locator('[data-glass-accordion]').first()
   const title=list.getByRole('button',{name:'外观',exact:true})
   await list.getByRole('button',{name:'访问权限',exact:true}).press('Home')
   await check(title,'pill title',true)
   await page.keyboard.press('Enter')
   await check(list.locator('[data-open] [data-glass-accordion-panel]'),'pill card',true)
   await page.keyboard.press('Escape')
   const search=page.getByRole('combobox',{name:'联想搜索',exact:true})
   await search.fill(' ')
   const chips=page.locator('[data-glass-pick]')
   await chips.first().waitFor()
   for(let i=0;i<3;i++){
    await page.keyboard.press('Tab')
    await check(chips.nth(i),'search category '+i,true)
   }
   await page.keyboard.press('Tab')
  })
  await visit('/docs/accordion',async check=>{
   const tiles=page.locator('[data-glass-accordion][data-variant=tiles]').first()
   await tiles.getByRole('button',{name:'Appearance'}).press('End')
   await check(tiles.getByRole('button',{name:'Notifications'}),'tile title')
  })
  await visit('/docs/dialog',async check=>{
   await page.getByRole('button',{name:'Spring launch',exact:true}).first().press('Enter')
   const field=page.getByRole('textbox',{name:'Board name',exact:true})
   await field.waitFor()
   await page.keyboard.press('Tab')
   await page.keyboard.press('Shift+Tab')
   await check(field,'rename field')
   await page.keyboard.press('Escape')
   await field.waitFor({state:'hidden'})
  })
  await page.close()
 }
 assert.deepEqual(errors,[])
 assert.deepEqual(failures,[])
 console.log('PASS: 56 keyboard outlines: Demo pills, open card, search categories, docs tiles and rename field at 320/1280, light/dark and forced colors')
}finally{await browser?.close();await server.close()}
