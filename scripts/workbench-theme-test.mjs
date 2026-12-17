import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {build} from 'vite'
import {chromium} from 'playwright'
import packaged from '@sparticuz/chromium'

// Run after npm run build:package. Exercise the actual built stylesheet and
// a real portalled Vitril dialog without Tailwind or site CSS in the consumer.
const entry=new URL('../packages/vue/dist/index.js',import.meta.url)
const css=await readFile(new URL('./style.css',entry),'utf8')
const bundle=await build({
 configFile:false,publicDir:false,envFile:false,logLevel:'error',
 define:{'process.env.NODE_ENV':JSON.stringify('production')},
 build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/workbench-theme.mjs',import.meta.url)),name:'Fixture',formats:['iife']}},
})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await packaged.executablePath(),args:packaged.args})
try{
 const page=await browser.newPage({reducedMotion:'no-preference',viewport:{width:393,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>route.abort())
 await page.setContent(`<!doctype html><html><body>
  <main id="app">
   <div id="outside" class="flex p-4">Unrelated content</div>
   <div id="preview" class="workbench-surface">Preview</div>
   <div id="annotated" data-vitril-text-role="caption" data-vitril-radius-role="panel" data-vitril-elevation="floating">Annotated</div>
   <div data-vitril-density="compact">
    <div id="compact" class="workbench-surface">Compact</div>
    <div data-vitril-density="default"><div id="normal" class="workbench-surface">Default</div></div>
   </div>
   <div id="mount"></div>
  </main>
 </body></html>`)
 await page.addStyleTag({content:css})
 await page.addStyleTag({content:`
  .workbench-surface {
   color: var(--vitril-text, #000);
   background-color: var(--vitril-surface, #fff);
   min-block-size: var(--vitril-control-min-height, 20px);
   padding-inline: var(--vitril-control-padding-inline, 0px);
   font-size: var(--vitril-control-font-size, 12px);
   transition: none var(--vitril-motion-fast, 0ms);
  }
 `})
 await page.addScriptTag({content:[bundle].flat().flatMap(output=>output.output).find(file=>file.type==='chunk').code})
 const set=({theme=null,density=null,enabled=true,cls=false}={})=>page.evaluate(({theme,density,enabled,cls})=>{
  const el=document.documentElement
  el.toggleAttribute('data-vitril-theme',enabled)
  for(const [name,value] of [['data-theme',theme],['data-vitril-density',density]]){
   if(value===null)el.removeAttribute(name)
   else el.setAttribute(name,value)
  }
  el.classList.toggle('dark',cls)
 },{theme,density,enabled,cls})
 const look=el=>el.evaluate(e=>{
  const s=getComputedStyle(e)
  return [s.backgroundColor,s.color,s.minHeight,s.paddingInlineStart,s.fontSize,s.transitionDuration]
 })
 const lookRoles=el=>el.evaluate(e=>{
  const s=getComputedStyle(e)
  return [s.fontFamily,s.fontSize,s.lineHeight,s.fontWeight,s.borderRadius,s.boxShadow,s.zIndex]
 })
 const annotated=page.locator('#annotated')
 const outside=page.locator('#outside')
 const select=(label)=>page.getByRole('combobox',{name:label+' select',exact:true})
 const button=(label)=>page.getByRole('button',{name:label+' button',exact:true})
 const box=locator=>locator.evaluate(e=>{
  const s=getComputedStyle(e)
  return [s.height,s.paddingLeft,s.paddingRight]
 })
 const dimensions=async label=>[await box(select(label)),await box(button(label))]
 const controlsNormal=[['48px','20px','16px'],['40px','20px','20px']]
 const controlsCompact=[['36px','14px','12px'],['32px','16px','16px']]
 const icon=page.getByRole('button',{name:'Inherited icon button',exact:true})
 const link=page.getByRole('link',{name:'Inherited link',exact:true})
 const square=el=>el.evaluate(e=>[getComputedStyle(e).height,getComputedStyle(e).width])
 const defaultOutside=await lookRoles(outside)
 const defaultAnnotated=await lookRoles(annotated)
 assert.deepEqual(defaultAnnotated,defaultOutside,'role markers alone must not style the consumer')
 const preview=page.locator('#preview')
 const optOut=['rgb(255, 255, 255)','rgb(0, 0, 0)','20px','0px','12px','0s']
 const light=['rgb(251, 251, 252)','rgb(11, 11, 12)']
 const dark=['rgb(8, 9, 10)','rgb(244, 244, 245)']
 const normal=['40px','16px','14px']
 const compact=['32px','12px','13px']
 assert.deepEqual(await look(preview),optOut)
 assert.deepEqual(await dimensions('Root density'),controlsNormal)
 assert.deepEqual(await square(icon),['40px','40px'])
 assert.deepEqual(await box(link),controlsNormal[1])
 await set()
 assert.deepEqual(await look(preview),[...light,...normal,'0.12s'])
 assert.deepEqual(await lookRoles(outside),defaultOutside)
 assert.deepEqual((await lookRoles(annotated)).slice(1,5),['13px','17.55px','400','16px'])
 assert.notEqual((await lookRoles(annotated))[5],'none')
 assert.deepEqual(await look(page.locator('#compact')),[...light,...compact,'0.12s'])
 assert.deepEqual(await look(page.locator('#normal')),[...light,...normal,'0.12s'])
 await set({theme:'dark',density:'compact'})
 assert.deepEqual(await look(preview),[...dark,...compact,'0.12s'])
 const dataDensity = label => Promise.all([
  page.getByLabel(label+' file',{exact:true}).evaluate(el=>getComputedStyle(el).minBlockSize),
  page.getByRole('table',{name:label+' table',exact:true}).getByRole('columnheader').evaluate(el=>getComputedStyle(el).paddingBlockStart),
 ])
 const dataCompact = ['32px','4.8px'], dataDefault = ['40px','10px']
 for(const label of ['Root density','Force compact','Local compact']) assert.deepEqual(await dataDensity(label),dataCompact,label)
 for(const label of ['Local default','Force default']) assert.deepEqual(await dataDensity(label),dataDefault,label)
 for(const label of ['Root density','Local compact','Force compact']) assert.deepEqual(await dimensions(label),controlsCompact,label)
 for(const label of ['Local default','Root explicit default']) assert.deepEqual(await dimensions(label),controlsNormal,label)
 assert.deepEqual(await dimensions('Root explicit size'),[controlsCompact[0],['48px','24px','24px']])
 assert.deepEqual(await square(icon),['32px','32px'])
 assert.deepEqual(await box(link),controlsCompact[1])
 await set({theme:'dark',density:'default'})
 assert.deepEqual(await dimensions('Root density'),controlsNormal,'root density toggles without remount')
 assert.deepEqual(await dimensions('Local compact'),controlsCompact,'inner compact wins under root default')
 await set({theme:'dark',density:'compact'})
 // The portalled panel stays on the existing layer/size contract; an
 // explicit density selects its row spacing, not the trigger's CSS scope.
 for(const [label,height] of [['Root density','40px'],['Force compact','32px']]){
  await select(label).click()
  const option=page.getByRole('option',{name:'Second option'})
  await option.waitFor()
  assert.equal((await box(option))[0],height)
  await page.keyboard.press('Escape')
  await option.waitFor({state:'detached'})
  assert.equal(await select(label).evaluate(e=>e===document.activeElement),true)
 }

 await page.getByRole('button',{name:'Show'}).click()
 const dialog=page.getByRole('dialog',{name:'Workbench dialog'})
 assert.equal(await dialog.evaluate(el=>el.closest('#app')===null),true,'the real panel must teleport away from consumer app markup')
 const panel=dialog.locator('.workbench-surface')
 assert.deepEqual(await look(panel),[...dark,...compact,'0.12s'])
 const title=dialog.getByRole('heading',{name:'Workbench dialog'})
 const description=dialog.getByText('Dialog guidance')
 assert.deepEqual((await lookRoles(title)).slice(1,4),['20px','28px','600'])
 assert.deepEqual((await lookRoles(description)).slice(1,4),['14px','22.75px','400'])
 assert.equal((await lookRoles(dialog)).at(-1),'50')
 await page.addStyleTag({content:`html {
  --vitril-font-sans: monospace;
  --vitril-text-size-title: 1.5rem;
  --vitril-text-weight-strong: 700;
  --vitril-radius-control: .625rem;
  --vitril-shadow-dialog: 0 4px 8px rgb(10 20 30 / 40%);
  --vitril-shadow-floating: 0 3px 6px rgb(10 20 30 / 50%);
  --vitril-z-panel: 120;
  --vitril-z-tooltip: 56;
 }`})
 assert.deepEqual((await lookRoles(title)).slice(0,4),['monospace','24px','33.6px','700'])
 assert.match((await lookRoles(dialog.locator('[data-vitril-elevation="dialog"]')))[5],/rgba\(10, 20, 30, 0.4\) 0px 4px 8px 0px/)
 assert.equal((await lookRoles(dialog)).at(-1),'50','theme scale must not reorder legacy dialogs')
 await dialog.getByRole('button',{name:'Help'}).hover()
 const tooltip=page.locator('.vitril-tooltip')
 await tooltip.waitFor()
 assert.deepEqual((await lookRoles(tooltip)).slice(0,5),['monospace','13px','17.55px','400','10px'])
 assert.match((await lookRoles(tooltip))[5],/rgba\(10, 20, 30, 0.5\) 0px 3px 6px 0px/)
 assert.equal((await lookRoles(tooltip)).at(-1),'56')
 await page.emulateMedia({forcedColors:'active',colorScheme:'light'})
 assert.deepEqual(await tooltip.evaluate(e=>{
  const s=getComputedStyle(e)
  return [s.backgroundColor,s.color,s.borderTopColor,s.boxShadow]
 }),['rgb(255, 255, 255)','rgb(0, 0, 0)','rgb(0, 0, 0)','none'])
 await page.emulateMedia({forcedColors:'none',reducedMotion:'reduce'})
 await page.keyboard.press('Escape')
 await tooltip.waitFor({state:'detached'})
 assert.equal(await dialog.count(),1,'Tooltip must dismiss ahead of the surrounding Dialog')
 await page.emulateMedia({reducedMotion:'reduce'})
 assert.deepEqual(await look(panel),[...dark,...compact,'0.001s'])
 await page.getByRole('button',{name:'Done'}).click()
 await dialog.waitFor({state:'detached'})
 await set({cls:true})
 assert.deepEqual(await look(preview),[...dark,...normal,'0.001s'])
 await set({theme:'light',cls:true})
 assert.deepEqual(await look(preview),[...light,...normal,'0.001s'])
 await page.addStyleTag({content:'html { --vitril-text: rgb(20, 20, 30); --vitril-control-min-height: 3rem; }'})
 assert.deepEqual(await look(preview),[light[0],'rgb(20, 20, 30)','48px','16px','14px','0.001s'])
 assert.deepEqual(await page.locator('#outside').evaluate(e=>{
  const s=getComputedStyle(e)
  return [s.display,s.paddingLeft]
 }),['block','0px'],'workbench styles must not enable unscoped Tailwind utilities')
 assert.deepEqual(errors,[])
}finally{
 await browser.close()
}
console.log('PASS: package opt-in, palette, typography/radius/elevation roles, density, reduced/forced colors, Dialog/Tooltip portals and layer isolation')
