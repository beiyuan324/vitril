import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { renderToString } from 'vue/server-renderer'
import { build } from 'vite'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { passwordFixture } from './fixtures/workbench-password-hydration.mjs'

const markup=await renderToString(passwordFixture().app)
const field=/<input[^>]+id="fixture-password"[^>]*>/i.exec(markup)?.[0] ?? ''
assert.ok(field.includes('type="password"'),'SSR still renders the native password field')
assert.ok(!/\s(?:default-?)?value\s*=/i.test(field) && !markup.includes('synthetic-'),
  'SSR must not include the model or a raw value attribute')
const result=await build({configFile:false,publicDir:false,envFile:false,logLevel:'error',
  define:{'process.env.NODE_ENV':JSON.stringify('development')},
  build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/workbench-password-hydration.mjs',import.meta.url)),name:'HydrateFixture',formats:['iife']}},
})
const code=[result].flat().flatMap(bundle=>bundle.output).find(item=>item.type==='chunk').code
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
try {
  for(const entry of ['preexisting-browser-value','trusted-typing','client-model']) {
    const page=await browser.newPage({reducedMotion:'reduce'})
    try {
      let warnings=0
      page.on('pageerror',()=>warnings++)
      page.on('console',m=>{if(m.type()==='warn'||m.type()==='error')warnings++})
      await page.route('**/*',r=>r.abort())
      await page.setContent('<!doctype html><meta charset="utf-8"><div id="root">'+markup+'</div>')
      const input=page.locator('#fixture-password')
      if(entry==='preexisting-browser-value')
        await input.evaluate(el=>{el.value=Array.from(crypto.getRandomValues(new Uint8Array(8))).join('-')})
      if(entry==='trusted-typing')
        await input.pressSequentially('dummy fixture', {delay:1})
      await input.evaluate(el=>{
        const descriptor=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')
        window.passwordWriteMetrics={count:0}
        Object.defineProperty(el,'value',{
          get(){return descriptor.get.call(this)},
          set(value){passwordWriteMetrics.count++;descriptor.set.call(this,value)},
        })
        window.originalPasswordField=el
      })
      await page.addScriptTag({content:code})
      await page.evaluate(()=>passwordHydration.hydrate())
      await page.waitForFunction(()=>passwordHydration.compare().matchesModel)
      assert.deepEqual(await page.evaluate(()=>passwordHydration.compare()),{
        hasValue:true,isInitial:entry==='client-model',matchesModel:true,matchesForm:true,
      },entry)
      assert.equal(await input.evaluate(el=>el===originalPasswordField),true,'do not replace the native field during hydration')
      assert.equal(await page.evaluate(()=>passwordWriteMetrics.count),entry==='client-model'?1:0,
        'hydration must not write over preexisting native contents')
      assert.equal(warnings,0,'unexpected hydration warning or page error')
      await input.press('End')
      await input.press('a')
      await page.waitForFunction(()=>passwordHydration.compare().matchesModel)
      await page.getByRole('button',{name:'Reset',exact:true}).click()
      await page.waitForFunction(()=>{
        const state=passwordHydration.compare()
        return !state.hasValue&&state.matchesModel&&state.matchesForm
      })
    } finally { await page.close() }
  }
} finally { await browser.close() }
console.log('PASS: packed password SSR omission, preserved native field/value during hydration, live model and form reset')
