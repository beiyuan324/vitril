import {pathToFileURL} from 'node:url'
import {offlineOutput} from './offline-output.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'
const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args})
try{
 const page=await browser.newPage({viewport:{width:1100,height:860},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(offlineOutput).href,{waitUntil:'domcontentloaded'})
 const carousel=page.locator('[aria-roledescription=carousel]')
 const viewport=carousel.locator('[tabindex="0"]').first()
 await viewport.scrollIntoViewIfNeeded()
 const b=await viewport.boundingBox()
 assert.ok(b)
 await page.mouse.move(b.x+b.width*.8,b.y+b.height/2)
 await page.mouse.down()
 await page.mouse.move(b.x+b.width*.27,b.y+b.height/2,{steps:16})
 // Test a deliberate drag and snap, not a fling. The carousel only
 // projects release velocity within 100 ms of the last mouse movement.
 await page.waitForTimeout(140)
 await page.mouse.up()
 await carousel.getByRole('radio',{name:'Mist',exact:true}).waitFor()
 assert.equal(await carousel.getByRole('radio',{name:'Mist',exact:true}).getAttribute('aria-checked'),'true')
 await viewport.press('ArrowRight')
 assert.equal(await carousel.getByRole('radio',{name:'Night',exact:true}).getAttribute('aria-checked'),'true')
 await viewport.press('Home')
 assert.equal(await carousel.getByRole('radio',{name:'Spectrum',exact:true}).getAttribute('aria-checked'),'true')
 assert.deepEqual(errors,[])
 console.log('PASS: carousel mouse drag, snapping and keyboard navigation')
}finally{await browser.close()}
