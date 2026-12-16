import {standaloneFile,demoFonts} from './standalone-demo.mjs'
import {offlineOutput} from './offline-output.mjs'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import bundled from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args})
let single
try{
 single=await standaloneFile(offlineOutput)
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 const remote=[],errors=[]
 page.on('request',r=>{if(r.url()!==single.url&&!r.url().startsWith('data:'))remote.push(r.url())})
 page.on('pageerror',e=>errors.push(e.message))
 await page.context().setOffline(true)
 await page.goto(single.url,{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'液态玻璃实验台'}).waitFor({timeout:12000})
 assert.ok((await page.locator('#third-party-notices').textContent()).includes(readFileSync('scripts/reka-bridge-notices.txt','utf8').trim()))
 const slider=page.getByRole('slider',{name:'亮度'})
 await slider.press('End')
 assert.deepEqual(await page.locator('#core [data-vitril-counter],#forms [data-vitril-counter]').allTextContents(),['100','100'])
 assert.equal(await page.title(),'Vitril · 交互演示')
 assert.equal(await page.locator('main header p.font-mono').innerText(),'Vitril')
 await page.getByRole('heading',{name:/渲染压力场景/}).waitFor()
 await page.getByRole('button',{name:'密度：8',exact:true}).click()
 const scene=page.locator('[data-showcase-scene]')
 assert.equal(await scene.getByRole('button',{name:/^Layer \d+$/}).count(),30)
 assert.equal(await scene.getAttribute('data-performance-tier'),'lightweight')
 assert.equal(await scene.locator('[data-glass-ready]').count(),0)
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 assert.deepEqual(errors,[])
 assert.deepEqual(remote,[],'Standalone HTML requested sibling files or network resources')
 // An unused subset or a legacy fallback can be missing without triggering a
 // request on this machine. Check all declared font sources, then real glyphs.
 const embedded=await page.evaluate(()=>{
  const rules=[...document.styleSheets].flatMap(sheet=>[...sheet.cssRules]).filter(rule=>rule instanceof CSSFontFaceRule)
  const sources=rules.flatMap(rule=>[...rule.style.getPropertyValue('src').matchAll(/url\(\s*["']?([^"')]+)/gi)])
  return sources.length>0&&sources.every(m=>m[1].startsWith('data:'))
 })
 assert.ok(embedded,'Every font source must be embedded in the standalone file')
 for(const {family,text,used} of await demoFonts(page)){
  assert.ok(used.some(([name,custom,count])=>custom&&count>0&&name.replace(/ Variable$/,'')===family),text+' must render in '+family+': '+JSON.stringify(used))
 }
 console.log('PASS: standalone HTML opens alone with embedded fonts, no external requests, and the 30-card scene works in a phone viewport')
}finally{await browser.close();await single?.dispose()}
