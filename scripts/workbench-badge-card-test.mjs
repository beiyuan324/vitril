import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/workbench-badge-card.mjs',async page=>{
 const status=page.locator('#status')
 const badge=text=>status.getByText(text,{exact:true})
 const color=el=>el.evaluate(e=>getComputedStyle(e).color)
 const noMotion=async()=>{assert.equal(await status.locator('canvas,[data-glass-marquee]').count(),0)}
 assert.deepEqual(await status.locator('[data-glass-badge]').allTextContents(),['Available','Waiting','Removed','No alerts','Plain static'])
 await noMotion()
 assert.equal(await color(badge('Available')),'rgb(0, 112, 68)')
 assert.equal(await color(badge('Waiting')),'rgb(149, 79, 0)')
 assert.equal(await color(badge('Removed')),'rgb(255, 255, 255)')
 await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'))
 assert.equal(await color(badge('Available')),'rgb(79, 214, 160)')
 assert.equal(await color(badge('Waiting')),'rgb(242, 194, 123)')
 await page.evaluate(()=>window.display.switchBadge('warning'))
 assert.equal(await color(badge('Available')),'rgb(242, 194, 123)')
 await noMotion()

 const link=page.getByRole('link',{name:'Browse products'})
 assert.equal(await link.getAttribute('href'),'/products')
 assert(await link.evaluate(el=>el.matches('a[data-glass-host]')))
 await link.focus()
 await page.keyboard.press('Enter')
 await page.waitForFunction(()=>window.display.path()==='/products')
 assert.equal(await link.getAttribute('aria-current'),'page')
 assert.equal(await page.getByRole('button',{name:'Card button'}).getAttribute('type'),'button')
})
console.log('PASS: static Badge under optical profile, semantic theme colors and existing RouterLink/native GlassCard')
