import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'
import { chooseDevice,checkDevice,checkChrome,checkGPU,checkTouch,serve,summarize } from './android-real-device.mjs'

const anyUSB='fixture device usb:1-1 model:Fixture transport_id:1'
assert.deepEqual(chooseDevice('List of devices attached\n'+anyUSB),anyUSB.split(' '))
assert.throws(()=>chooseDevice('emulator-5554 device transport_id:1'),/No authorized/)
assert.throws(()=>chooseDevice('192.0.2.1:5555 device transport_id:1','192.0.2.1:5555'),/TCP/)
assert.throws(()=>chooseDevice('fixture unauthorized','fixture'),/not authorized/)
assert.throws(()=>chooseDevice(anyUSB+'\nfixture2 device usb:2-1'),/Several/)
const fixture={row:anyUSB.split(' '),devpath:'usb:1-1',deviceModel:'Fixture Phone',osVersion:'16',qemu:['','0'],characteristics:'nosdcard'}
checkDevice(fixture)
assert.throws(()=>checkDevice({...fixture,row:['fixture','device'],devpath:'unknown'}),/physical USB/)
assert.throws(()=>checkDevice({...fixture,qemu:['1','']}),/emulator/)
assert.throws(()=>checkDevice({...fixture,deviceModel:'sdk_gphone64_x86_64'}),/emulator/)
assert.throws(()=>checkDevice({...fixture,characteristics:'tablet'}),/phone/)
const meta={Browser:'Chrome/142.0.1.2','User-Agent':'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.1.2 Mobile Safari/537.36'}
checkChrome(meta)
assert.throws(()=>checkChrome({...meta,Browser:'HeadlessChrome/142.0.1.2'}),/regular Chrome/)
assert.throws(()=>checkChrome({...meta,'User-Agent':meta['User-Agent'].replace('; K)', '; K; wv)')}),/regular Chrome/)
const gpu={renderer:'ANGLE (Qualcomm, Adreno (TM) 740, Vulkan)',unmasked:true,ua:meta['User-Agent'],touch:5,dpr:3,visible:true}
checkGPU(gpu)
assert.throws(()=>checkGPU({...gpu,renderer:'ANGLE (Google, SwiftShader Device (Subzero))'}),/physical WebGL/)
assert.throws(()=>checkGPU({...gpu,visible:false}),/foreground/)
assert.equal(summarize({frames:[10,11,17,50],draws:30,visible:true,duration:88},'x','full').p95ms,50)
assert.throws(()=>summarize({frames:[],draws:0,visible:true,duration:0},'x','full'),/invalid/)
console.log('PASS: mocked hardware/Chrome/GPU restrictions and frame math')

if(process.argv.includes('--browser')){
 const port=4178
 const server=await serve(port)
 let browser
 try {
  browser=await chromium.launch({executablePath:await packaged.executablePath(),args:packaged.args})
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true})
  const page=await context.newPage()
  const session=await context.newCDPSession(page)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.on('console',message=>{
   if(message.type()==='error')errors.push(message.text())
  })
  await page.goto('http://127.0.0.1:'+port+'/demo')
  await page.getByRole('heading',{name:'液态玻璃实验台'}).waitFor()
  await page.locator('[data-showcase-scene] [data-scene-card]').first().waitFor()
  const adapter={
   evaluate:(fn,...args)=>page.evaluate(`(${fn.toString()})(${args.map(value=>JSON.stringify(value)).join(',')})`),
   send:(...args)=>session.send(...args),
  }
  assert.deepEqual(await checkTouch(adapter),{partialSlide:true,fullSlide:true,rangeDrag:true})
  assert.deepEqual(errors,[])
  console.log('PASS: production /demo loaded on the restricted localhost server; Android touch test code ran in Chromium emulation (not hardware).')
 }finally{
  await browser?.close()
  await new Promise(r=>server.close(r))
 }
}
