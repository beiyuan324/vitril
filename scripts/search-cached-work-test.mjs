// No virtual clock or real network: release a public Search provider's single
// result only after actual Shift+Tab has dismissed the list. Count rank work,
// not renderer timing. The same local/remote rows must be ready at refocus.
import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/search-cached-work.mjs',async page=>{
 await page.evaluate(()=>{
  const original=String.prototype.normalize,rank={local:0,remote:0}
  String.prototype.normalize=function(...args){
   const label=String(this)
   if(label.startsWith('Entry '))rank.local++
   if(label.startsWith('Xylophone '))rank.remote++
   return original.apply(this,args)
  }
  window.rank=()=>({...rank})
 })
 const input=page.getByRole('combobox',{name:'Catalog search'})
 const options=page.getByRole('option')
 const desired=page.getByRole('option',{name:/Otherx keep/})
 const rank=()=>page.evaluate(()=>window.rank())
 await input.press('x')
 await desired.waitFor()
 await input.press('ArrowDown')
 await desired.and(page.locator('[aria-selected=true]')).waitFor()
 assert.equal(await input.getAttribute('aria-busy'),'true')
 await input.press('Shift+Tab')
 const previous=page.getByRole('button',{name:'Previous',exact:true})
 await previous.and(page.locator(':focus')).waitFor()
 assert.equal(await input.getAttribute('aria-expanded'),'false')
 assert.equal(await options.count(),0)
 const before=await rank()
 await page.evaluate(()=>window.cachedWork.deliver())
 await page.waitForFunction(()=>document.querySelector('[role=combobox]').getAttribute('aria-busy')==='false')
 assert.equal(await options.count(),0)
 const hidden=await rank()
 await page.keyboard.press('Tab')
 await input.and(page.locator(':focus')).waitFor()
 await desired.and(page.locator('[aria-selected=true]')).waitFor()
 assert.equal(await input.inputValue(),'x')
 assert.equal(await options.count(),34)
 const active=await input.getAttribute('aria-activedescendant')
 assert.equal(await desired.getAttribute('id'),active)
 assert.equal(await options.first().textContent(),'Xylophone 0Catalog')
 const state=await page.evaluate(()=>window.cachedWork.api())
 assert.deepEqual(state,{started:1,aborted:0})
 const reopened=await rank()
 const stats={hidden:{local:hidden.local-before.local,remote:hidden.remote-before.remote},
  reopened:{local:reopened.local-hidden.local,remote:reopened.remote-hidden.remote},state}
 await input.press('Enter')
 assert.equal(await page.locator('output').textContent(),'chosen')
 assert.equal(await input.inputValue(),'')
 // A legitimate local data update invalidates the rank cache. The old
 // active descendant cannot be revived after it no longer matches.
 await input.press('x')
 await input.press('ArrowDown')
 await desired.and(page.locator('[aria-selected=true]')).waitFor()
 await input.press('Shift+Tab')
 await previous.and(page.locator(':focus')).waitFor()
 await page.evaluate(()=>{window.cachedWork.rename();window.cachedWork.deliver()})
 await page.waitForFunction(()=>document.querySelector('[role=combobox]').getAttribute('aria-busy')==='false')
 await page.keyboard.press('Tab')
 const first=page.getByRole('option',{name:/Xylophone 0/})
 await first.and(page.locator('[aria-selected=true]')).waitFor()
 assert.equal(await desired.count(),0)
 assert.equal(await input.getAttribute('aria-activedescendant'),await first.getAttribute('id'))
 await input.press('Enter')
 assert.equal(await page.locator('output').textContent(),'result0')
 console.log(JSON.stringify(stats))
 if(!process.argv.includes('--observe')){
  assert.deepEqual(stats.hidden,{local:0,remote:0})
  assert.deepEqual(stats.reopened,{local:0,remote:32})
 }
 console.log('PASS: deferred ranking keeps a 34-row cached result, the active item and its single request')
})
