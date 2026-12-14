import {pathToFileURL} from 'node:url'
import {offlineOutput} from './offline-output.mjs'
import { chromium } from 'playwright'
import bundled from '@sparticuz/chromium'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
 const remote=[],errors=[]
 page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url())})
 page.on('pageerror',e=>errors.push(e.message))
 await page.context().setOffline(true)
 await page.goto(pathToFileURL(offlineOutput).href,{waitUntil:'domcontentloaded'})
 await page.getByRole('heading',{name:'液态玻璃实验台'}).waitFor({timeout:12000})
 await page.getByRole('heading',{name:/渲染压力场景/}).waitFor()
 await page.getByRole('button',{name:'密度：8',exact:true}).click()
 const scene=page.locator('[data-showcase-scene]')
 assert.equal(await scene.getByRole('button',{name:/^Layer \d+$/}).count(),30)
 if(await scene.getByRole('button',{name:'流畅模式',exact:true}).count()){
  assert.ok(await scene.locator('canvas').count()<=6)
  await scene.getByRole('button',{name:'流畅模式',exact:true}).click()
  assert.ok(await scene.locator('canvas').count()>=30)
  await scene.getByRole('button',{name:'全折射',exact:true}).click()
 }
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 assert.deepEqual(errors,[])
 assert.deepEqual(remote,[])
 console.log('PASS: standalone HTML opens offline with no network and the 30-card scene works in a phone viewport')
}finally{await browser.close()}
