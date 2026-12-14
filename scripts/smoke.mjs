import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { chromium } from 'playwright'
import bundledChromium from '@sparticuz/chromium'
const url = 'http://127.0.0.1:4186'
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4186', '--strictPort'], { stdio: 'inherit' })
let browser
try {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(url)).ok) break } catch {}
    await new Promise(r => setTimeout(r, 100))
  }
  browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH ?? await bundledChromium.executablePath(),
    args: [...bundledChromium.args.filter(x => !x.includes('disable-webgl')), '--enable-unsafe-swiftshader']})
  const page = await browser.newPage({reducedMotion:'reduce'})
  const errors = []
  page.on('pageerror', e => errors.push(e.stack))
  page.on('console', m => { if (m.type() === 'error') console.log('browser:', m.text()) })
  await page.goto(url, {waitUntil:'domcontentloaded'})
  assert.match(await page.locator('h1').innerText({timeout:10000}), /Glass that bends the page/i)
  await page.getByRole('slider').first().press('End')
  await page.waitForURL('**/docs')
  await page.goto(url+'/docs/button')
  const save = page.getByRole('button', {name:'Save', exact:true}).first()
  await save.click()
  await page.getByRole('button', {name:'Saved', exact:true}).waitFor()
  await page.goto(url+'/docs/slide-to-confirm')
  await page.getByRole('slider',{name:'Slide to stop',exact:true}).press('End')
  await page.getByRole('status').filter({hasText:'Stopped'}).waitFor()
  await page.goto(url+'/docs/tabs')
  await page.getByRole('radio',{name:'Week',exact:true}).first().press('ArrowRight')
  assert.equal(await page.getByRole('radio',{name:'Month',exact:true}).first().getAttribute('aria-checked'),'true')
  await page.getByText('Distance this month',{exact:true}).waitFor()
  const from=await page.getByRole('radio',{name:'Month',exact:true}).first().boundingBox()
  const to=await page.getByRole('radio',{name:'Day',exact:true}).first().boundingBox()
  assert.ok(from&&to)
  await page.mouse.move(from.x+from.width/2,from.y+from.height/2)
  await page.mouse.down()
  await page.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:10})
  await page.mouse.up()
  await page.getByText('Distance this day',{exact:true}).waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS: homepage, confirmation and navigation, async button, slider state, keyboard tabs, no uncaught page errors')
} finally {
  await browser?.close()
  server.kill()
}
