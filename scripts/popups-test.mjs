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
 // The docs page mounts DocPreview asynchronously, after the router shell.
 // A real PopupAnchor installs this style in its mounted hook.
 await page.locator('style#liquid-glass-popup').waitFor({state:'attached'})
 const toolbar=page.locator('[role=toolbar][aria-label="Message actions"]')
 const more=toolbar.locator('button[aria-label="More"]')
 await more.press('Enter')
 const menu=page.getByRole('menu')
 await menu.waitFor()
 assert.equal(await more.getAttribute('aria-expanded'),'true')
 assert.ok(await toolbar.locator('canvas').count()>=1)
 await menu.getByRole('menuitem',{name:/Duplicate/}).click()
 await page.getByRole('status').getByText('Duplicate',{exact:true}).waitFor()
 // Reka returns focus in a later task to avoid stealing it from a newly
 // opened layer. Menu removal alone does not signal focus restoration.
 const returned=async()=>{
  await page.locator('[role=menu]').waitFor({state:'detached',timeout:1000})
  await more.and(page.locator(':focus')).waitFor({timeout:1000})
  assert.equal(await more.getAttribute('aria-expanded'),'false')
  assert.equal(await more.evaluate(el=>el===document.activeElement && !el.closest('[inert],[aria-hidden=true]')),true)
 }
 await returned()
 // Locator.press() would focus the trigger itself and mask a broken return.
 for(let i=0;i<2;i++){
  await page.keyboard.press('Enter')
  await menu.and(page.locator(':focus-within')).waitFor({timeout:3000})
  await page.keyboard.press('Escape')
  await returned()
 }
 assert.deepEqual(errors,[])
 console.log('PASS: group-anchored menu returns focus after selection and repeated keyboard Escape')
 await page.close()
}finally{await browser?.close();server.kill()}
