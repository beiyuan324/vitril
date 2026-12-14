import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

const origin='http://127.0.0.1:4205'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4205','--strictPort'],{stdio:'inherit'})
let browser
try {
 let ready=false
 for(let i=0;i<60&&!ready;i++){
  try{ready=(await fetch(origin+'/docs/dialog')).ok}catch{}
  if(!ready)await new Promise(r=>setTimeout(r,100))
 }
 assert(ready,'Vue preview did not start')
 browser=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args})
 const page=await browser.newPage({viewport:{width:1120,height:900},reducedMotion:'reduce'})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(origin+'/docs/dialog',{waitUntil:'domcontentloaded'})
 const focused=()=>page.evaluate(()=>document.activeElement?.textContent?.trim())
 const expectFocus=async label=>{await page.waitForFunction(label=>document.activeElement?.textContent?.trim()===label,label);assert.equal(await focused(),label)}
 const album=page.locator('[data-album-frame]')
 const share=album.getByRole('button',{name:'Share album'})
 await share.click()
 const inline=album.getByRole('dialog',{name:'Share This Album'})
 await inline.waitFor()
 assert.equal(await inline.evaluate(e=>getComputedStyle(e).position),'absolute')
 const notNow=inline.getByRole('button',{name:'Not Now'})
 const copy=inline.getByRole('button',{name:'Copy Link'})
 await copy.focus()
 await page.keyboard.press('Tab')
 await expectFocus('Not Now')
 await notNow.click()
 await inline.waitFor({state:'hidden'})
 assert(await share.isVisible())
 await share.click()
 await copy.click()
 await inline.waitFor({state:'hidden'})
 await album.getByRole('button',{name:'Link copied'}).waitFor()

 const discard=page.getByRole('button',{name:'Close Draft',exact:true})
 await discard.click()
 const stack=page.getByRole('alertdialog',{name:'Save the changes to “Spring launch”?'})
 await stack.waitFor()
 await expectFocus('Cancel')
 const stackButtons=stack.getByRole('button')
 assert.deepEqual(await stackButtons.allTextContents(),['Save','Don’t Save','Cancel'])
 const stackY=await stackButtons.evaluateAll(els=>els.map(el=>el.getBoundingClientRect().y))
 assert(stackY[0]<stackY[1]&&stackY[1]<stackY[2])
 await page.keyboard.press('Escape')
 await stack.waitFor({state:'hidden'})
 await expectFocus('Close Draft')
 await discard.click()
 await stack.getByRole('button',{name:'Don’t Save'}).click()
 const discarded=page.getByRole('button',{name:'Closed without saving'})
 await discarded.click()
 await discard.click()
 await stack.getByRole('button',{name:'Save',exact:true}).click()
 await page.getByRole('button',{name:'Saved and closed'}).waitFor()

 const empty=page.getByRole('button',{name:'Empty Trash',exact:true}).first()
 await empty.click()
 const alert=page.getByRole('alertdialog',{name:'Empty the trash?'})
 await alert.waitFor()
 await expectFocus('Cancel')
 await page.mouse.click(10,10)
 assert(await alert.isVisible(),'Clicking outside dismissed an alert')
 const suppress=alert.getByRole('checkbox',{name:'Don’t ask again'})
 await suppress.click()
 await alert.getByRole('button',{name:'Cancel',exact:true}).click()
 await alert.waitFor({state:'hidden'})
 await empty.click()
 await alert.waitFor()
 await alert.getByRole('button',{name:'Empty Trash'}).click()
 const restore=page.getByRole('button',{name:'Put them back'})
 await restore.click()
 await empty.click()
 await restore.waitFor()
 assert.equal(await alert.count(),0)
 assert.deepEqual(errors,[])
 console.log('PASS: Vue inline share, stacked save/discard, and destructive alert examples')
}finally{await browser?.close();server.kill()}
