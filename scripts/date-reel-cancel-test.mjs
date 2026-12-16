// Build first; exercise the real Demo with a contact held while Tab opens a modal.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright'
import bundled from '@sparticuz/chromium'

const server = await preview({configFile:false, logLevel:'error', preview:{host:'127.0.0.1',port:0}})
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
let browser
try {
 browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH ?? await bundled.executablePath(), args:bundled.args})
 for (const [width,height,motion] of [[393,852,'reduce'],[1280,880,'no-preference']]) {
  const page = await browser.newPage({viewport:{width,height}, reducedMotion:motion, hasTouch:true, isMobile:width<600})
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  await page.route('**/*', r=>r.request().url().startsWith(origin+'/') ? r.continue() : r.abort())
  page.setDefaultTimeout(8000)
  await page.goto(origin+'/demo')
  await page.locator('#app[data-vue-ready=true]').waitFor()
  const cdp = await page.context().newCDPSession(page)
  const touch = (type,point) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point ? [point] : []})
  const key = k => page.keyboard.press(k)
  const focused = target => target.and(page.locator(':focus')).waitFor()
  const minute = page.locator('#forms [role=spinbutton][aria-label=Minute]')
  const value = page.locator('#forms p.font-mono')
  const dialog = page.getByRole('dialog',{name:'复杂弹层'})
  const picker = page.getByRole('combobox',{name:'对话框内角色'})
  const trigger = page.getByRole('button',{name:'打开对话框',exact:true})
  const center = async () => {
   await minute.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}))
   const box = await minute.boundingBox()
   return {x:box.x+box.width/2, y:box.y+box.height/2}
  }
  const check = async n => {
   await page.waitForFunction(n=>{
    const el = document.querySelector('#forms [role=spinbutton][aria-label=Minute]')
    if (el.getAttribute('aria-valuenow') !== String(n) || el.firstElementChild.style.opacity !== '1') return false
    const cells = [...el.querySelectorAll(':scope > span > span')]
    return cells.filter(cell=>{
     const m = new DOMMatrixReadOnly(cell.style.transform)
     return m.a===1 && m.d===1 && !m.f && cell.textContent===String(n)
    }).length===2
   },n)
   assert.equal(await value.textContent(),'2026-12-14T09:'+n)
  }
  const press = async (offset=0) => {
   const point = await center()
   point.y += offset
   assert(await minute.evaluate((el,{x,y})=>el===document.elementFromPoint(x,y), point))
   await touch('touchStart',point)
   await focused(minute)
   return point
  }
  await center()
  await check(30)
  // A completed tap must still settle if the user moves away during the spring.
  await press(41)
  await touch('touchEnd')
  await key('Tab')
  await check(35)
  await key('Shift+Tab')
  await focused(minute)
  await key('ArrowDown')
  await check(30)
  const drag = async () => {
   const point = await press()
   await touch('touchMove',{...point,y:point.y-42})
  }
  await drag()
  await touch('touchCancel')
  await check(30)
  await drag()
  await page.waitForTimeout(90) // release at rest instead of flicking
  await touch('touchEnd')
  await check(35)
  await key('ArrowDown')
  await check(30)

  for (const kind of ['tap','drag']) {
   if (kind==='drag') await drag()
   else await press(41)
   for (let i=0;i<4;i++) await key('Tab')
   await focused(trigger)
   await key('Enter')
   await focused(picker)
   await touch('touchEnd')
   await focused(picker)
   assert.equal(await value.textContent(),'2026-12-14T09:30',kind+' released behind a modal must not change the date')
   await key('Escape')
   await dialog.waitFor({state:'detached'})
   await focused(trigger)
   for (let i=0;i<4;i++) await key('Shift+Tab')
   await focused(minute)
   await check(30)
   await key('ArrowUp')
   await check(35)
   await key('ArrowDown')
   await check(30)
  }
  assert.deepEqual(errors,[])
  await cdp.detach()
  await page.close()
 }
 console.log('PASS: committed tap, canceled and valid drag, late release behind dialog, focus return and keyboard')
} finally { await browser?.close(); await server.close() }
