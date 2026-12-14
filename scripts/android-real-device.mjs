#!/usr/bin/env node
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createServer } from 'node:http'
import { lstat, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { fingerprintBuild } from './android-build-fingerprint.mjs'
import { capturePerformanceScene, summarizeCadence } from './frame-budget.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const built = join(root, 'dist')
const runFile = promisify(execFile)
const wait = ms => new Promise(r => setTimeout(r, ms))
const local = '127.0.0.1'
const deviceSocket = 'localabstract:chrome_devtools_remote'
const soft = /swiftshader|llvmpipe|softpipe|software|basic render|virtualbox|virgl|gfxstream|ranchu|goldfish/i
const timeLimit = 90_000
const navURL = port => `http://${local}:${port}/demo`
const validPort = value => /^\d+$/.test(value) && +value >= 1024 && +value <= 65535
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.woff2':'font/woff2', '.woff':'font/woff', '.svg':'image/svg+xml',
  '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.json':'application/json', '.ico':'image/x-icon' }

// Pure checks used by the mock/self-test. USB evidence needs either adb's long
// listing or its device path, and a socket-name resemblance alone is not enough.
export function chooseDevice(list, wanted) {
  const records = list.split(/\r?\n/).map(s => s.trim().split(/\s+/)).filter(t =>
    t.length >= 2 && ['device','offline','unauthorized','recovery','sideload','no'].includes(t[1]))
  if (wanted) {
    const row = records.find(x => x[0] === wanted)
    assert(row?.[1] === 'device', 'The selected Android is not authorized and online. Check the cable and the USB debugging prompt.')
    assert(!/[:.]\d+$|^emulator-/i.test(row[0]), 'A TCP or emulated device is not eligible. Use a USB Android phone.')
    return row
  }
  const candidates = records.filter(x => x[1] === 'device' && !/[:.]\d+$|^emulator-/i.test(x[0]))
  assert(candidates.length === 1, candidates.length > 1
    ? 'Several Android devices are online. Select the physical USB phone with --serial.'
    : 'No authorized Android phone is attached. Use USB, unlock the phone, and accept USB debugging.')
  return candidates[0]
}

export function checkDevice({row, devpath, deviceModel, osVersion, qemu, characteristics}) {
  assert(row.some(item => item.startsWith('usb:')) || /^usb:/i.test(devpath),
    'ADB did not identify the selected connection as physical USB.')
  assert(!qemu.some(flag => flag && flag !== '0') && !soft.test(deviceModel) &&
    !/(?:^|[^a-z0-9])(emulator|sdk_gphone|generic|cuttlefish)/i.test(deviceModel),
    'Android emulators and virtual Android devices do not qualify as real-device evidence.')
  assert(deviceModel && deviceModel.length <= 100 && /^\d[\w.-]{0,39}$/.test(osVersion),
    'Could not determine a phone model and Android version.')
  assert(!/(tablet|tv|watch|automotive)/i.test(characteristics),
    'The connected device does not report a phone build configuration.')
}

export function checkChrome(meta) {
  assert(/^Chrome\/\d[\d.]*$/.test(meta.Browser ?? '') &&
    /Android/.test(meta['User-Agent'] ?? '') && /Chrome\/\d/.test(meta['User-Agent'] ?? '') &&
    !/; wv\)|WebView|HeadlessChrome|Chromium\//i.test(meta['User-Agent'] ?? ''),
    'The USB endpoint is not regular Chrome on Android. Open and foreground Chrome, not an in-app WebView.')
}

export function checkPhoneViewport(profile) {
  assert(/Android/.test(profile.ua) && /Mobile/.test(profile.ua) && profile.touch > 0 &&
    Number.isFinite(profile.dpr) && profile.dpr > 0 && profile.visible,
    'Could not verify native Android touch and a foreground mobile viewport.')
}

export async function serve(port) {
  const server = createServer(async (req,res) => {
    try {
      if(!['GET','HEAD'].includes(req.method) || req.headers.host !== `${local}:${port}`) return res.writeHead(403).end()
      const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname)
      const relative = pathname === '/demo' ? 'index.html' : pathname.replace(/^\//,'')
      const file = resolve(built,relative)
      if(!file.startsWith(built+sep) || !(await lstat(file)).isFile()) return res.writeHead(404).end()
      const asset = await readFile(file)
      return res.writeHead(200,{
        'Content-Type':mime[extname(file)] ?? 'application/octet-stream',
        'Content-Length':asset.length,
        'Cache-Control':'no-store',
        'X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; form-action 'none'; object-src 'none'; base-uri 'none'",
      }).end(req.method === 'HEAD' ? undefined : asset)
    }catch { res.writeHead(404).end() }
  })
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(port,local,ok)})
  return server
}

class CDP {
  constructor(socket) {
    this.socket = socket
    this.id = 0
    this.pending = new Map()
    this.listeners = new Map()
    socket.addEventListener('message', ({data}) => {
      const event = JSON.parse(data)
      if (event.id && this.pending.has(event.id)) {
        const pending = this.pending.get(event.id)
        this.pending.delete(event.id)
        clearTimeout(pending.timer)
        if(event.error) pending.reject(new Error(`Chrome CDP ${pending.method} failed: ${event.error.message}`))
        else pending.resolve(event.result)
      } else if (event.method) {
        for (const callback of this.listeners.get(event.method) ?? []) callback(event.params)
      }
    })
    socket.addEventListener('close',()=>{
      for (const entry of this.pending.values()) {
        clearTimeout(entry.timer)
        entry.reject(new Error('Chrome’s USB debugging connection closed.'))
      }
      this.pending.clear()
    })
  }
  static async open(url) {
    const socket = new WebSocket(url)
    await new Promise((ok,bad)=>{
      const timeout = setTimeout(()=>{socket.close();bad(new Error('Chrome CDP socket timed out.'))},8000)
      socket.addEventListener('open',()=>{clearTimeout(timeout);ok()},{once:true})
      socket.addEventListener('error',()=>{clearTimeout(timeout);bad(new Error('Could not open Chrome’s local CDP socket.'))},{once:true})
    })
    return new CDP(socket)
  }
  on(name, callback) {
    const callbacks = this.listeners.get(name) ?? []
    this.listeners.set(name,[...callbacks,callback])
  }
  send(method, params={}) {
    assert(this.socket.readyState === WebSocket.OPEN, 'Chrome debugging socket is not open.')
    const id = ++this.id
    return new Promise((resolve,reject)=>{
      const timer = setTimeout(()=>{
        this.pending.delete(id)
        reject(new Error(`Chrome CDP timed out during ${method}.`))
      },timeLimit)
      this.pending.set(id,{method,timer,resolve,reject})
      this.socket.send(JSON.stringify({id,method,params}))
    })
  }
  async evaluate(fn,...args) {
    const {result,exceptionDetails}=await this.send('Runtime.evaluate',{
      expression:`(${fn.toString()})(${args.map(value=>JSON.stringify(value)).join(',')})`, awaitPromise:true, returnByValue:true,
    })
    if(exceptionDetails) throw Error(result?.description?.split('\n')[0] ?? 'Android Chrome evaluation failed.')
    return result.value
  }
  close(){ this.socket.close() }
}

async function readEndpoint(endpoint,path, options) {
  const response = await fetch(endpoint+path,{...options,redirect:'error',signal:AbortSignal.timeout(5000)})
  assert(response.ok, `Chrome DevTools endpoint ${path.split('?')[0]} returned HTTP ${response.status}.`)
  return response.json()
}

function targetSocket(page, port) {
  assert(page.type === 'page' && /^[A-Za-z0-9_-]+$/.test(page.id) && page.url === 'about:blank',
    'Chrome did not create an isolated test tab.')
  const supplied = new URL(page.webSocketDebuggerUrl)
  assert(supplied.protocol === 'ws:' && ['127.0.0.1','localhost','[::1]'].includes(supplied.hostname) &&
    supplied.pathname === '/devtools/page/'+page.id && !supplied.search && !supplied.username && !supplied.password,
    'Chrome reported a non-local or unexpected CDP target URL.')
  return `ws://${local}:${port}${supplied.pathname}`
}

function lookupRect(selector, label) {
  const element = [...document.querySelectorAll(selector)].find(el => !label ||
    (el.getAttribute('aria-label') ?? el.getAttribute('aria-labelledby')?.split(/\s+/)
      .map(id=>document.getElementById(id)?.textContent.trim()).filter(Boolean).join(' ') ?? el.textContent.trim()) === label)
  if (!element) return null
  element.scrollIntoView({block:'center',inline:'center',behavior:'instant'})
  return true
}
function settledRect(selector, label) {
  const element = [...document.querySelectorAll(selector)].find(el => !label ||
    (el.getAttribute('aria-label') ?? el.getAttribute('aria-labelledby')?.split(/\s+/)
      .map(id=>document.getElementById(id)?.textContent.trim()).filter(Boolean).join(' ') ?? el.textContent.trim()) === label)
  if (!element) return null
  const {x,y,width,height} = element.getBoundingClientRect()
  const {width:vw,height:vh} = visualViewport ?? {width:innerWidth,height:innerHeight}
  return {x,y,width,height,vw,vh}
}

async function until(tab, fn, args, label, timeout = 12_000) {
  const end = Date.now() + timeout
  while (Date.now() < end) {
    try {
      const value=await tab.evaluate(fn,...args)
      if(value) return value
    } catch (error) {
      if (!/execution context (was )?destroyed|Cannot find context|Inspected target navigated/i.test(error.message)) throw error
    }
    await wait(150)
  }
  throw Error(label)
}

async function activateTouch(tab, selector, label, from, to, steps=20) {
  await until(tab,lookupRect,[selector,label],`Could not find test control: ${label}.`)
  await wait(300)
  const b=await tab.evaluate(settledRect,selector,label)
  assert(b?.width>0 && b?.height>0,`Test control ${label} did not become visible.`)
  const y=Math.round(b.y+b.height/2)
  const start=Math.round(b.x+from(b.width))
  const end=Math.round(b.x+to(b.width))
  assert(y>0&&y<b.vh&&start>0&&start<b.vw&&end>0&&end<b.vw,
    `Test control ${label} is not fully visible in the native Chrome viewport.`)
  const event=(type,x)=>tab.send('Input.dispatchTouchEvent',{type,touchPoints:
    type==='touchEnd'||type==='touchCancel'?[]:[{x,y,id:0,radiusX:3,radiusY:3,force:1}]})
  await event('touchStart', start)
  let finished = false
  try {
    if(steps){
      for(let i=1;i<=steps;i++){
        await wait(16)
        await event('touchMove',Math.round(start+(end-start)*i/steps))
      }
    }else await wait(50)
    await event('touchEnd', end)
    finished = true
  } finally {
    if(!finished) await event('touchCancel',end).catch(()=>{})
  }
}

export async function checkTouch(tab) {
  const slider = '[role=slider]'
  const label = '滑动确认发送'
  const thumb = width => Math.min(25,width*.105)
  // Require the partial touch to move, then return to idle without confirmation.
  // Watching mutations while events occur prevents calling a missed input a pass.
  await tab.evaluate(label=>{
    const el=[...document.querySelectorAll('[role=slider]')].find(e=>e.getAttribute('aria-label')===label)
    if (!el) throw Error('Missing slide-to-confirm control')
    globalThis.__androidSlideMax=0
    globalThis.__androidSlideObs=new MutationObserver(records=>{
      for(const record of records) globalThis.__androidSlideMax=Math.max(globalThis.__androidSlideMax,
        Number(record.oldValue) || 0, Number(el.getAttribute('aria-valuenow')) || 0)
    })
    globalThis.__androidSlideObs.observe(el,{attributes:true,attributeFilter:['aria-valuenow'],attributeOldValue:true})
  },label)
  await activateTouch(tab,slider,label,thumb,width=>width*.35)
  await until(tab,label=>{
    const el=[...document.querySelectorAll('[role=slider]')].find(e=>e.getAttribute('aria-label')===label)
    return el?.getAttribute('aria-valuenow')==='0' && globalThis.__androidSlideMax>0 && globalThis.__androidSlideMax<100
  },[label],'Partial slide did not move and return to idle without confirmation.')
  await tab.evaluate(()=>globalThis.__androidSlideObs.disconnect())
  assert.equal(await tab.evaluate(()=>[...document.querySelectorAll('output')].some(e=>e.textContent.trim()==='Slide confirmed')),false)
  await activateTouch(tab,slider,label,thumb,width=>width-9,24)
  await until(tab,()=>[...document.querySelectorAll('output')].some(e=>e.textContent.trim()==='Slide confirmed'),
    [],'Full slide did not confirm.')
  const range='#forms [role=slider][aria-labelledby]'
  const old = await tab.evaluate(selector=>Number(document.querySelector(selector)?.getAttribute('aria-valuenow')),range)
  assert(Number.isFinite(old),'Brightness range value is not readable.')
  await activateTouch(tab,range,'亮度',width=>width*.45,width=>width*.78)
  await until(tab,(selector,value)=>Number(document.querySelector(selector)?.getAttribute('aria-valuenow'))>value,
    [range,old],'Dragging the brightness range did not increase its value.')
  return {partialSlide:true,fullSlide:true,rangeDrag:true}
}

export async function measureScene(tab) {
  await activateTouch(tab,'[data-showcase-scene] button','密度：8',w=>w/2,w=>w/2,0)
  await until(tab,()=>{
    const scene=document.querySelector('[data-showcase-scene]')
    return scene?.querySelectorAll('[data-scene-card]').length===30 &&
      scene.getAttribute('data-performance-tier')==='lightweight'
  },[],'Expected 30-card performance mode did not become active.')
  await tab.evaluate(()=>{
    document.querySelector('[aria-label="渲染压力滚动区"]')?.scrollIntoView({block:'center',behavior:'instant'})
  })
  await wait(1100)
  const results=[]
  for(const scenario of ['dynamic-background','nested-scroll','tab-interaction']){
    const trace=await tab.evaluate(capturePerformanceScene,{scenario,sampleMs:10_000})
    if(scenario==='nested-scroll')assert(trace.scrollSpan>25,'The scroll workload did not move.')
    if(scenario==='tab-interaction')assert(trace.actions>=8,'The tab workload did not run.')
    results.push({scenario,cards:30,tier:'lightweight',opticalContexts:0,actions:trace.actions,
      scrollSpan:trace.scrollSpan,...summarizeCadence(trace.intervals)})
  }
  return results
}

function adbClient(path) {
  return async (...args) => {
    const env={...process.env}
    delete env.ADB_SERVER_SOCKET
    delete env.ANDROID_ADB_SERVER_ADDRESS
    delete env.ANDROID_ADB_SERVER_PORT
    try {
      const r = await runFile(path,['-P','5037',...args],{env,timeout:12_000,maxBuffer:1024*1024})
      return r.stdout.trim()
    } catch (e) {
      if(e.code==='ENOENT') throw Error('ADB was not found. Install Android SDK Platform-Tools or pass its adb path with --adb.')
      // ADB errors may echo the device serial. Keep those out of shared diagnostics.
      throw Error(`Local ADB did not complete ${args[0]==='-s'?args[2]:args[0]}. Check USB, device authorization, and port availability.`)
    }
  }
}

export async function main(argv) {
  const {values:flags}=parseArgs({args:argv,options:{
    adb:{type:'string'},serial:{type:'string'},port:{type:'string',default:'4177'},out:{type:'string'},
    'dry-run':{type:'boolean'},preflight:{type:'boolean'},help:{type:'boolean'},
  }})
  if(flags.help) {
    console.log('Usage: node scripts/android-real-device.mjs [--adb PATH] [--serial SERIAL] [--port 4177] [--out PATH] [--preflight | --dry-run]')
    console.log('Run npm run build first. Use an authorized physical USB phone with regular Chrome foregrounded. No Wi-Fi or emulator.')
    console.log('--dry-run checks the local app server and build without ADB; --preflight additionally verifies USB device metadata and never maps ports.')
    console.log('Default report: .visual/android/real-device.json (not tracked; contains no serial).')
    return
  }
  assert(!(flags['dry-run']&&flags.preflight),'Select only one of --dry-run and --preflight.')
  assert(validPort(flags.port),'Use a local port from 1024 through 65535.')
  assert((await lstat(join(built,'index.html')).catch(()=>null))?.isFile(), 'Run npm run build first.')
  const buildSha256 = await fingerprintBuild(built)
  const port=+flags.port
  if(flags['dry-run']){
    const s=await serve(port)
    try{
      const response=await fetch(navURL(port),{redirect:'error',signal:AbortSignal.timeout(5000)})
      assert(response.ok && /text\/html/.test(response.headers.get('content-type')),'Local /demo route is not available.')
      const script=/<script[^>]*type="module"[^>]*src="([^"]+)"/.exec(await response.text())?.[1]
      assert(script?.startsWith('/assets/'),'Production module entry was not linked in the built HTML.')
      const module=await fetch(`http://${local}:${port}${script}`,{redirect:'error',signal:AbortSignal.timeout(5000)})
      assert(module.ok && /javascript/.test(module.headers.get('content-type')),'The module assets are not available.')
      console.log(JSON.stringify({status:'local-server-only',buildSha256,hardwareSampleCollected:false},null,2))
      return
    }finally{await new Promise(r=>s.close(r))}
  }

  const adb=adbClient(flags.adb??process.env.ADB??'adb')
  const row=chooseDevice(await adb('devices','-l'),flags.serial)
  const run=(...args)=>adb('-s',row[0],...args)
  const prop=name=>run('shell','getprop',name)
  const devpath=await run('get-devpath')
  const [deviceModel,osVersion,qemu1,qemu2,characteristics]=await Promise.all([
    prop('ro.product.model'),prop('ro.build.version.release'),prop('ro.kernel.qemu'),prop('ro.boot.qemu'),
    prop('ro.build.characteristics'),
  ])
  checkDevice({row,devpath,deviceModel,osVersion,qemu:[qemu1,qemu2],characteristics})
  if (flags.preflight) {
    console.log(JSON.stringify({status:'usb-device-identified',deviceModel,osVersion,buildSha256,hardwareSampleCollected:false},null,2))
    return
  }

  const out=resolve(flags.out ?? join(root,'.visual/android/real-device.json'))
  const errors=[]
  let server, mapped, forward, tab, target, endpoint, cleaning
  const cleanup=()=>cleaning??=(async()=>{
    tab?.close()
    if(target&&endpoint){
      // Close only the page created by this runner, never a browser or another tab.
      await fetch(endpoint+'/json/close/'+target,{redirect:'error',signal:AbortSignal.timeout(4000)}).catch(()=>{})
    }
    if(forward) await run('forward','--remove','tcp:'+forward).catch(()=>console.error('Could not remove the runner’s local Chrome forward.'))
    if(mapped) await run('reverse','--remove','tcp:'+port).catch(()=>console.error('Could not remove the runner’s test-site USB reverse.'))
    if(server) await new Promise(r=>server.close(r))
  })()
  const onINT=()=>void cleanup().finally(()=>process.exit(130))
  const onTERM=()=>void cleanup().finally(()=>process.exit(143))
  process.once('SIGINT',onINT)
  process.once('SIGTERM',onTERM)
  try {
    server=await serve(port)
    await run('reverse','--no-rebind','tcp:'+port,'tcp:'+port)
    mapped=true
    const assigned=await run('forward','tcp:0',deviceSocket)
    assert(validPort(assigned),'ADB did not return a valid local Chrome-forward port.')
    forward=Number(assigned)
    endpoint=`http://${local}:${forward}`
    const meta=await readEndpoint(endpoint,'/json/version').catch(()=>{
      throw Error('Chrome’s USB debugging endpoint is not ready. Open regular Chrome on the phone and keep it unlocked and foregrounded.')
    })
    checkChrome(meta)
    const page=await readEndpoint(endpoint,'/json/new?about:blank',{method:'PUT'})
    const ws=targetSocket(page,forward)
    target=page.id
    tab=await CDP.open(ws)
    tab.on('Runtime.exceptionThrown',event=>errors.push(event.exceptionDetails?.exception?.description?.split('\n')[0]??event.exceptionDetails?.text??'Page error'))
    await tab.send('Runtime.enable')
    await tab.send('Page.enable')
    await tab.send('Network.enable')
    await tab.send('Network.setCacheDisabled',{cacheDisabled:true})
    await tab.send('Page.addScriptToEvaluateOnNewDocument',{source:`(() => {
      globalThis.__glassOpticalContexts=0
      const base=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        if(/^(webgl|webgl2|experimental-webgl)$/.test(kind))globalThis.__glassOpticalContexts++
        return base.call(this,kind,...args)
      }
      globalThis.__androidDemoReady=null
      const watch = new MutationObserver(()=>{
        if(document.querySelector('[data-showcase-scene]')){
          globalThis.__androidDemoReady=performance.now()
          watch.disconnect()
        }
      })
      watch.observe(document,{childList:true,subtree:true})
      globalThis.__androidLcp=null
      try{new PerformanceObserver((list)=>{globalThis.__androidLcp=list.getEntries().at(-1)?.startTime??globalThis.__androidLcp})
        .observe({type:'largest-contentful-paint',buffered:true})}catch{}
    })()`})
    await tab.send('Page.bringToFront')
    const navigation=await tab.send('Page.navigate',{url:navURL(port)})
    assert(!navigation.errorText,'The phone could not navigate through the localhost USB reverse.')
    await until(tab,url=>location.href===url && !!document.querySelector('[data-showcase-scene]')&&document.readyState==='complete',
      [navURL(port)],'The production demo did not load in Android Chrome.')
    const profile=await tab.evaluate(()=>({ua:navigator.userAgent,touch:navigator.maxTouchPoints,
      width:innerWidth,height:innerHeight,dpr:devicePixelRatio,visible:!document.hidden}))
    checkPhoneViewport(profile)
    await wait(1000)
    const coldNavigation=await tab.evaluate(()=>{
      const nav=performance.getEntriesByType('navigation')[0]
      const fcp=performance.getEntriesByName('first-contentful-paint')[0]
      const time=n=>Number.isFinite(n)?+n.toFixed(1):null
      return { cacheDisabled:true,domContentLoadedMs:time(nav?.domContentLoadedEventEnd),loadMs:time(nav?.loadEventEnd),
        fcpMs:time(fcp?.startTime),lcpMs:time(globalThis.__androidLcp),demoReadyMs:time(globalThis.__androidDemoReady) }
    })
    const touch=await checkTouch(tab)
    const data=await measureScene(tab)
    assert.equal(await fingerprintBuild(built),buildSha256,'The production build changed during measurement; run again.')
    const result={schemaVersion:2,createdAt:new Date().toISOString(),buildSha256,
      device:'physical-phone',deviceModel,osVersion,transport:'usb',browser:meta.Browser,renderingProfile:'performance',
      viewport:{width:profile.width,height:profile.height,dpr:profile.dpr},coldNavigation,touch,data,errors}
    await mkdir(dirname(out),{recursive:true})
    const temp=out+'.'+process.pid+'.tmp'
    try{
      await writeFile(temp,JSON.stringify(result,null,2)+'\n',{mode:0o600,flag:'wx'})
      await rename(temp,out)
    }finally{await rm(temp,{force:true})}
    console.log(JSON.stringify({status:'device-sampled',report:out,coldNavigation,data,touch,errorCount:errors.length},null,2))
    if(errors.length) process.exitCode=1
  } finally {
    await cleanup()
    process.removeListener('SIGINT',onINT)
    process.removeListener('SIGTERM',onTERM)
  }
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1})
}
