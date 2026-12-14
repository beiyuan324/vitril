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
 await page.locator('#app[data-vue-ready="true"]').waitFor()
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
 // The prior request has already finished. Aborting a pending request
 // alone cannot keep Enter from committing the now-stale remote match.
 const previous=await page.locator('footer output').textContent()
 await search.fill('zzz')
 await search.press('Enter')
 assert.equal(await search.inputValue(),'zzz')
 await scope.getByText('No results',{exact:true}).waitFor()
 assert.equal(await page.locator('footer output').textContent(),previous)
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
 // Keyboard navigation within the field (including its chips) is allowed.
 // On leaving it, do not cover the next focus target with the old list.
 await search.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}))
 await search.fill(' ')
 for(const label of ['人物','地点','项目']){
  await page.keyboard.press('Tab')
  await scope.getByRole('button',{name:label,exact:true}).and(page.locator(':focus')).waitFor({timeout:3000})
 }
 await page.keyboard.press('Tab')
 const role=page.getByRole('combobox',{name:'角色',exact:true})
 await role.and(page.locator(':focus')).waitFor({timeout:3000})
 assert.equal(await search.getAttribute('aria-expanded'),'false')
 assert.equal(await role.evaluate(el=>{
  const rect=el.getBoundingClientRect()
  return el.contains(document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2))
 }),true)
 await search.focus()
 assert.equal(await search.inputValue(),' ')
 await scope.getByRole('option',{name:/Tokyo/}).waitFor()
 await search.press('Escape')

 // Freeze only this page's clock while navigating the local answers: the
 // remote layer must not resolve until the real keyboard has moved twice.
 const now=Date.now()
 await page.clock.install({time:new Date(now)})
 await page.clock.pauseAt(new Date(now+1000))
 await search.fill('a')
 await page.keyboard.press('ArrowDown')
 await page.keyboard.press('ArrowDown')
 const selected=()=>search.evaluate(el=>{
  const row=document.getElementById(el.getAttribute('aria-activedescendant'))
  return [el===document.activeElement,row?.getAttribute('aria-selected'),row?.innerText.split('\n')[0]]
 })
 assert.equal(await search.getAttribute('aria-busy'),'true')
 assert.deepEqual(await selected(),[true,'true','Grace Hopper'])
 await page.clock.runFor(300)
 await scope.getByRole('option',{name:/Aurora/}).waitFor({timeout:3000})
 assert.equal(await search.getAttribute('aria-busy'),'false')
 assert.deepEqual(await selected(),[true,'true','Grace Hopper'],'remote rows must not replace a keyboard selection')
 await page.keyboard.press('Enter')
 assert.equal(await page.locator('footer output').textContent(),'Grace Hopper')
 assert.equal(await search.inputValue(),'')
 await page.clock.resume()

 // A result extending outside the card must be legible and actually tappable
 // in front of the adjacent date reel, not just present in the DOM.
 const phone=await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true,colorScheme:'dark',reducedMotion:'no-preference'})
 phone.on('pageerror',e=>errors.push(e.message))
 await phone.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await phone.goto(url+'/demo')
 await phone.locator('#app[data-vue-ready="true"]').waitFor()
 const mobileSearch=phone.getByRole('combobox',{name:'联想搜索'})
 await mobileSearch.fill(' ')
 const result=phone.getByRole('option',{name:/Tokyo/})
 await result.waitFor()
 const alpha=await mobileSearch.evaluate(el=>{
  const css=getComputedStyle(el.closest('[data-glass-host]'))
  const ctx=document.createElement('canvas').getContext('2d')
  ctx.fillStyle=css.backgroundColor;ctx.fillRect(0,0,1,1)
  return ctx.getImageData(0,0,1,1).data[3]/255
 })
 assert.ok(alpha>=.95,'CSS results should obscure text showing through from other controls')
 await result.tap({timeout:5000})
 await phone.locator('footer output').getByText('Tokyo',{exact:true}).waitFor({state:'attached',timeout:3000})
 assert.equal(await mobileSearch.inputValue(),'')
 await phone.close()
 assert.deepEqual(errors,[])
 console.log('PASS: search completion, Escape, stale requests and results, stable active result during async reranking, layer browsing, Backspace, Tab dismissal and touch selection above cards')
}finally{await browser?.close();server.kill()}
