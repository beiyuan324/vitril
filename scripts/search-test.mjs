import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'
const url='http://127.0.0.1:4191'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4191','--strictPort'],{stdio:'inherit'})
let browser
try{
 for(let i=0;i<80;i++){try{if((await fetch(url)).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
 browser=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({viewport:{width:1180,height:900},reducedMotion:'reduce'})
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'/demo')
 const search=page.getByRole('combobox',{name:'联想搜索'})
 const scope=search.locator('xpath=ancestor::div[contains(@class,"liquid-search")]')
 await search.fill('ada')
 await scope.getByRole('option',{name:/Ada Lovelace/}).waitFor()
 await search.press('Tab')
 assert.equal(await search.inputValue(),'Ada Lovelace')
 await search.press('Escape')
 assert.equal(await search.inputValue(),'')
 await scope.getByRole('listbox').waitFor({state:'hidden'})
 await search.fill('a')
 await scope.getByRole('option',{name:/Aurora/}).waitFor()
 await search.press('Escape')
 await search.fill('a')
 await search.fill('Tokyo')
 await scope.getByRole('option',{name:/Tokyo/}).waitFor()
 await page.waitForTimeout(400)
 assert.equal(await scope.getByRole('option',{name:/Aurora/}).count(),0)
 await search.press('Escape')
 await search.focus()
 await scope.getByRole('button',{name:'地点',exact:true}).click()
 await scope.getByRole('option',{name:'Taipei',exact:true}).waitFor()
 assert.equal(await scope.getByRole('option',{name:/Ada/}).count(),0)
 await search.press('Backspace')
 await scope.getByRole('listbox').waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 console.log('PASS: search completion, Escape, async results, stale request invalidation, empty-query layer browsing, Backspace')
}finally{await browser?.close();server.kill()}
