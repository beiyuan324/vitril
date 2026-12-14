import {pathToFileURL} from 'node:url'
import {offlineOutput} from './offline-output.mjs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:[...packaged.args,'--disable-webgl']})
try{
 const page=await browser.newPage({viewport:{width:320,height:700},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.context().setOffline(true)
 await page.goto(pathToFileURL(offlineOutput).href,{waitUntil:'domcontentloaded'})
 assert.equal(await page.evaluate(()=>Boolean(document.createElement('canvas').getContext('webgl2'))),false)
 await page.getByRole('heading',{name:'液态玻璃实验台'}).waitFor()
 const search=page.getByRole('combobox',{name:'联想搜索'})
 await search.fill('Ada')
 await page.getByRole('option',{name:/Ada Lovelace/}).waitFor()
 await search.press('Escape')
 assert.equal(await search.inputValue(),'')
 const select=page.getByRole('combobox',{name:'角色',exact:true})
 await select.click()
 await page.getByRole('option',{name:'Admin',exact:true}).click()
 await select.getByText('Admin',{exact:true}).waitFor()
 await page.getByRole('button',{name:'显示三条通知',exact:true}).click()
 const notices=page.getByRole('complementary',{name:'Notifications'})
 await notices.getByRole('button',{name:'Show all 3 notifications'}).click()
 await notices.getByRole('button',{name:'Clear',exact:true}).click()
 await notices.getByText('Layout saved',{exact:true}).waitFor({state:'hidden'})
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 assert.deepEqual(errors,[])
 console.log('PASS: WebGL-disabled offline browser, CSS fallback, search and select, toast stack and clear, 320px viewport')
}finally{await browser.close()}
