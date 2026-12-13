import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import packaged from '@sparticuz/chromium'

const root=resolve(process.env.REACT_REFERENCE||'../liquid-glass-react')
const baseline=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert(baseline.startsWith('ce60ac1'), 'Use the pinned React reference and build its production output first.')
const {pageOf,centre,perform}=await import(pathToFileURL(resolve(root,'perf/kit/pages.mjs')).href)
const suite=['accordion','tabs','slide-to-confirm','dialog']
const selected=process.env.PARITY_CASES?.split(',')??suite
assert(selected.length&&selected.every(x=>suite.includes(x))&&new Set(selected).size===selected.length)
const scenarios=selected.map(pageOf)
const variants=[
 {name:'react',url:'http://127.0.0.1:4187',args:['scripts/serve-reference.mjs',resolve(root,'.output/public')]},
 {name:'vue',url:'http://127.0.0.1:4194',args:['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4194','--strictPort']},
]
const output='.visual/upstream', runs=Number(process.env.PARITY_RUNS??3)
assert(Number.isInteger(runs)&&runs>0&&runs<=10)
const fallback=process.env.PARITY_FALLBACK==='1'
const mobile={viewport:{width:393,height:852},deviceScaleFactor:2,hasTouch:true,isMobile:true,colorScheme:'light',reducedMotion:fallback?'reduce':'no-preference'}
const wait=(ms)=>new Promise(r=>setTimeout(r,ms))
const timeout={timeout:8000}
const captures=process.env.PARITY_SCREENSHOTS==='1'
const assertionStages={
 accordion:['Salah','Shahada'],tabs:['Month','Day'],
 'slide-to-confirm':['Stopped'],dialog:['open','Escape'],
}
function wrap(page,session,app){
 return {
  evaluate:input=>page.evaluate(app==='vue'
   ? input.replaceAll('[role=listitem] button','[data-glass-accordion-item] button')
   : input),
  send:(method,args)=>session.send(method,args),
  touch:(type,x,y)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y,id:0}]}),
 }
}
function p95(values){const ordered=values.toSorted((a,b)=>a-b);return +(ordered[Math.ceil(.95*ordered.length)-1]??0).toFixed(1)}
async function beginCapture(page){
 await page.evaluate(()=>{
  const frame={times:[],running:true,first:performance.now(),end:null}
  let last
  function sample(time){
   if(last!==undefined)frame.times.push(time-last)
   last=time
   if(frame.running)requestAnimationFrame(sample)
  }
  window.__upstreamParityCapture=frame
  requestAnimationFrame(sample)
 })
}
async function endCapture(page){
 const sample=await page.evaluate(()=>{
  const entry=window.__upstreamParityCapture
  entry.running=false
  return {times:entry.times,ms:performance.now()-entry.first}
 })
 const {times,ms}=sample
 return {samples:times.length,durationMs:Math.round(ms),p95Ms:p95(times),over33Ms:times.filter(t=>t>33.4).length}
}
async function behavior(page,tab,scenario,directory,app){
 let index=0
 const details={}
 let dialogTrigger
 if(scenario.slug==='dialog'){
  dialogTrigger=page.locator('main .bg-stage').first().locator('button').first()
  assert.match((await dialogTrigger.innerText()).trim(),/Spring launch/)
 }
 for(const step of scenario.steps){
  if(scenario.slug==='slide-to-confirm'&&step[0]==='drag'){
   // Success resets by design. Keep evidence even if the software renderer
   // blocks the CDP controller long enough for the state to reset.
   await page.evaluate(()=>{
    window.__upstreamSlideLabels=[]
    const slider=document.querySelector('main .bg-stage [role=slider]')
    const observer=new MutationObserver(records=>{
     for(const r of records)if(r.oldValue)window.__upstreamSlideLabels.push(r.oldValue)
     const value=slider.getAttribute('aria-valuetext')
     if(value)window.__upstreamSlideLabels.push(value)
    })
    observer.observe(slider,{attributeOldValue:true,attributeFilter:['aria-valuetext']})
   })
  }
  await perform(tab,{...scenario,steps:[step]})
  if(step[0]==='wait')continue
  const expected=assertionStages[scenario.slug][index++]
  try{
  switch(scenario.slug){
   case 'tabs':
    await page.locator('main .bg-stage').first().getByRole('radio',{name:expected,checked:true,exact:true}).waitFor(timeout)
    await page.getByText('Distance this '+expected.toLowerCase(),{exact:true}).waitFor(timeout)
    break
   case 'accordion':
    await page.waitForFunction(name=>[...document.querySelectorAll('main .bg-stage button[aria-expanded=true]')].some(b=>b.textContent.trim()===name),expected,{...timeout,polling:100})
    await page.locator('main .bg-stage').first().locator(`[data-glass-accordion-item="${expected.toLowerCase()}"] [data-glass-accordion-panel]`).waitFor(timeout)
    break
   case 'slide-to-confirm':
    await page.waitForFunction(label=>window.__upstreamSlideLabels?.includes(label),expected,{...timeout,polling:100})
    break
   case 'dialog':
    if(expected==='open'){
     const pane=page.getByRole('dialog',{name:'Rename Board'})
     await pane.waitFor(timeout)
     const field=pane.getByRole('textbox',{name:'Board name'})
     await field.waitFor(timeout)
     await page.waitForFunction(()=>Boolean(document.activeElement?.closest('[role=dialog]')),null,{...timeout,polling:100})
     details.openFocus=await page.evaluate(()=>{
      const input=document.activeElement
      return {field:input?.getAttribute('aria-label')==='Board name',allSelected:input instanceof HTMLInputElement&&input.selectionStart===0&&input.selectionEnd===input.value.length}
     })
     // Native mobile focus handling in the upstream dialog can land on the
     // pane itself. Record that difference rather than treating it as a lost tap.
     if(app==='vue')assert.deepEqual(details.openFocus,{field:true,allSelected:true})
    }else{
     await page.getByRole('dialog',{name:'Rename Board'}).waitFor({state:'hidden',...timeout})
     await page.waitForFunction(()=>document.activeElement?.textContent?.includes('Spring launch'),null,timeout)
    }
    break
  }
  }catch(error){throw new Error(`Action ${index} (${step[0]} → ${expected}): ${error.message}`,{cause:error})}
  if(captures)await page.screenshot({path:`${directory}/${index}-${expected}.png`})
 }
 assert.equal(index,assertionStages[scenario.slug].length,'All expected action checkpoints must be reached')
 return details
}
async function start(server){
 const child=spawn(process.execPath,server.args,{stdio:'inherit'})
 for(let i=0;i<80;i++){
  if(child.exitCode!==null)throw new Error(server.name+' could not start')
  try{if((await fetch(server.url)).ok)return child}catch{}
  await wait(100)
 }
 child.kill()
 throw new Error(server.name+' did not serve '+server.url)
}
const children=[],report=[],failures=[]
let browser
try{
 await mkdir(output,{recursive:true})
 for(const variant of variants)children.push(await start(variant))
 const hardware=process.env.PARITY_HARDWARE==='1'
 if(hardware)assert(process.env.CHROMIUM_PATH,'Set CHROMIUM_PATH to an installed hardware-accelerated browser.')
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),
  args:[...(hardware?[]:packaged.args),...(fallback?['--disable-webgl']:[])],headless:process.env.PARITY_HEADFUL!=='1'})
 async function visit(variant,scenario,run,validate){
  const ctx=await browser.newContext(mobile)
  const page=await ctx.newPage()
  try{
   const resourceErrors=[], runtimeErrors=[]
   page.on('pageerror',e=>runtimeErrors.push(e.message))
   page.on('response',res=>{if(res.url().startsWith(variant.url)&&res.status()>=400)resourceErrors.push(res.url()+' '+res.status())})
   // Keep measurement local and the same for both builds.
   await page.route('**/*',r=>r.request().url().startsWith(variant.url+'/')?r.continue():r.abort())
   const res=await page.goto(variant.url+scenario.path,{waitUntil:'domcontentloaded',timeout:25000})
   assert.equal(res?.status(),200)
   assert.equal(new URL(page.url()).pathname.replace(/\/$/,''),scenario.path)
   await page.locator('main .bg-stage').first().waitFor(timeout)
   const tab=wrap(page,await ctx.newCDPSession(page),variant.name)
   await centre(tab)
   await wait(scenario.settle)
   if(validate){
    const dir=`${output}/${variant.name}/${scenario.slug}`
    if(captures){
     await mkdir(dir,{recursive:true})
     await page.screenshot({path:dir+'/0-rest.png'})
    }
    const details=await behavior(page,tab,scenario,dir,variant.name)
    report.push({app:variant.name,scenario:scenario.slug,verified:assertionStages[scenario.slug],...details})
   }else{
    await beginCapture(page)
    await perform(tab,scenario)
    const interaction=await endCapture(page)
    await beginCapture(page)
    await wait(scenario.after)
    const settle=await endCapture(page)
    report.push({app:variant.name,scenario:scenario.slug,run,interaction,settle})
   }
   assert.deepEqual(runtimeErrors,[])
   assert.deepEqual(resourceErrors,[])
  }finally{await ctx.close()}
 }
 async function checked(variant,scenario,run,validation){
  try{await visit(variant,scenario,run,validation)}
  catch(error){const message=`${variant.name}/${scenario.slug}/${validation?'behavior':run}: ${error.message}`;failures.push(message);console.error(message)}
 }
 for(const scenario of scenarios)for(const variant of variants)await checked(variant,scenario,0,true)
 if(!fallback&&!failures.length&&!process.env.PARITY_BEHAVIOR_ONLY){
  for(const scenario of scenarios)for(let run=1;run<=runs;run++){
   for(const variant of run%2===1?variants:variants.toReversed())await checked(variant,scenario,run,false)
  }
 }
 const expected=scenarios.flatMap(scenario=>variants.map(variant=>variant.name+':'+scenario.slug)).toSorted()
 assert.equal(new Set(expected).size,expected.length)
 const actual=report.filter(x=>x.verified).map(x=>x.app+':'+x.scenario).toSorted()
 if(JSON.stringify(actual)!==JSON.stringify(expected))failures.push('The two builds must cover the same complete scenario manifest.')
 const modifier=selected.length===suite.length?'':'-'+selected.join('-')
 await writeFile(output+'/'+(fallback?'fallback':'report')+modifier+'.json',JSON.stringify({baseline,browser:await browser.version(),profile:mobile,
  renderer:fallback?'WebGL disabled; correctness only':hardware?'hardware requested; verify actual renderer independently':'software headless Chromium; not physical device proof',
  report,failures},null,2)+'\n')
 assert.deepEqual(failures,[])
 console.log('PASS: upstream '+selected.join(', ')+' touch/keyboard sequences on both production builds')
}finally{
 await browser?.close()
 for(const child of children)child.kill()
}
