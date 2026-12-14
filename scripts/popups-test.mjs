import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'
const url='http://127.0.0.1:4193'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4193','--strictPort'],{stdio:'inherit'})
let browser
try{
 for(let i=0;i<60;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args})
 const page=await browser.newPage({viewport:{width:1120,height:900},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'/docs/dropdown-menu')
 // Prerendered controls are visible before the lazy route has hydrated.
 await page.locator('#app[data-vue-ready="true"]').waitFor()
 const toolbar=page.locator('[role=toolbar][aria-label="Message actions"]')
 const more=toolbar.locator('button[aria-label="More"]')
 await more.press('Enter')
 const menu=page.getByRole('menu')
 await menu.waitFor()
 assert.equal(await more.getAttribute('aria-expanded'),'true')
 assert.ok(await toolbar.locator('canvas').count()>=1)
 await menu.getByRole('menuitem',{name:/Duplicate/}).click()
 await page.getByRole('status').getByText('Duplicate',{exact:true}).waitFor()
 await more.press('Enter')
 await menu.waitFor()
 await page.keyboard.press('Escape')
 await menu.waitFor({state:'hidden'})
 assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')),'More')
 assert.deepEqual(errors,[])
 console.log('PASS: group-anchored menu keyboard opening, item action and Escape focus return')
}finally{await browser?.close();server.kill()}
