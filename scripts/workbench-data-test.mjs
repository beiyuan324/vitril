import assert from 'node:assert/strict'
import {checkComponentPage} from './component-test-page.mjs'

await checkComponentPage('scripts/fixtures/workbench-data.mjs',async page => {
  const upload = page.getByLabel('Import fixture',{exact:true})
  const table = page.getByRole('table',{name:'Accounts fixture'})
  const region = page.getByRole('region',{name:'Accounts fixture'})
  const state = patch => page.evaluate(patch => workbenchData.state(patch),patch)
  const files = () => page.evaluate(() => workbenchData.files)
  const name = (name,mimeType,content) => ({name,mimeType,buffer:Buffer.from(content)})
  const drag = (type='Files') => upload.evaluate((input,type) => {
    const dataTransfer = new DataTransfer()
    if (type === 'Files') {
      dataTransfer.items.add(new File(['{}'],'a.data',{type:'application/json'}))
      dataTransfer.items.add(new File(['fake'],'photo.png',{type:'image/png'}))
    } else dataTransfer.setData('text/plain','not a file')
    const make = kind => new DragEvent(kind,{dataTransfer,bubbles:true,cancelable:true})
    return [!input.dispatchEvent(make('dragover')), !input.dispatchEvent(make('drop'))]
  },type)
  assert.ok(await page.getByLabel('Off',{exact:true}).isDisabled())
  assert.ok(await upload.evaluate(input => !input.name && input.type === 'file' && input.multiple &&
    input.ownerDocument.getElementById(input.getAttribute('aria-describedby')).textContent.includes('8 bytes')))
  await page.evaluate(() => workbenchData.focus())
  assert.equal(await upload.evaluate(input => document.activeElement === input),true)
  await upload.setInputFiles([
    name('sample.CSV','text/plain','a,b'),
    name('note.txt','text/plain','hi'),
    name('big.json','application/json','0123456789'),
    name('small.json','application/json','{}'),
    name('more.csv','text/csv','1'),
  ])
  assert.deepEqual(await files(),[{
    accepted:[['sample.CSV',3,true],['small.json',2,true]],
    rejected:[['note.txt','type'],['big.json','size'],['more.csv','count']],
  }])
  await page.evaluate(() => workbenchData.clear())
  assert.equal(await upload.evaluate(input => input.files.length),0)
  await upload.setInputFiles(name('sample.CSV','text/plain','a,b'))
  assert.equal((await files()).length,2)
  assert.deepEqual(await drag('Text'),[false,false])
  assert.deepEqual(await drag(),[true,true])
  assert.deepEqual((await files()).at(-1),{accepted:[['a.data',2,true],['photo.png',4,true]],rejected:[]})
  await state({multiple:false})
  assert.deepEqual(await drag(),[true,true])
  assert.deepEqual((await files()).at(-1),{accepted:[['a.data',2,true]],rejected:[['photo.png','count']]})
  await state({disabled:true})
  assert.ok(await upload.isDisabled())
  assert.deepEqual(await drag(),[true,true])
  assert.equal((await files()).length,4)
  await state({disabled:false,drop:false})
  assert.deepEqual(await drag(),[false,false])
  assert.equal((await files()).length,4)

  assert.equal(await table.getByRole('columnheader').count(),3)
  assert.equal(await table.getByRole('rowheader').count(),144)
  assert.equal(await table.getByRole('row').count(),145)
  assert.equal(await table.getByRole('cell',{name:'Active',exact:true}).count(),72)
  const order = () => table.getByRole('rowheader').allTextContents()
  assert.equal((await order())[0],'0')
  await table.getByRole('rowheader',{name:'0',exact:true}).evaluate(el => {el.parentNode.dataset.probe = 'kept'})
  await state({reverse:true})
  assert.equal((await order())[0],'143')
  assert.equal((await order()).at(-1),'0')
  assert.equal(await table.getByRole('rowheader',{name:'0',exact:true}).evaluate(el => el.parentNode.dataset.probe),'kept')
  await table.getByRole('button',{name:'Open 143',exact:true}).click()
  assert.deepEqual(await page.evaluate(() => workbenchData.actions),[143])
  const padding = () => table.getByRole('columnheader').first().evaluate(el => Number.parseFloat(getComputedStyle(el).paddingBlockStart))
  const compact = await padding()
  await state({compact:false})
  assert.ok(await padding() > compact)
  assert.equal(await table.getByRole('columnheader',{name:'ID',exact:true}).evaluate(el => getComputedStyle(el).textAlign),'end')
  assert.ok(await region.evaluate(el => el.scrollWidth > el.clientWidth &&
    document.documentElement.scrollWidth === document.documentElement.clientWidth))
  await region.evaluate(el => { el.scrollLeft = 0 })
  await region.press('ArrowRight')
  await page.waitForFunction(() => document.querySelector('[role=region]').scrollLeft > 0)
  await page.locator('html').evaluate(el => {el.dir = 'rtl'; el.dataset.glassProfile = 'optical'})
  assert.equal(await table.getByRole('columnheader',{name:'ID',exact:true}).evaluate(el => getComputedStyle(el).direction),'rtl')
  assert.equal(await page.locator('canvas,[data-glass-host]').count(),0)
  await state({empty:true})
  assert.equal(await table.getByRole('rowheader').count(),0)
  assert.equal(await table.getByRole('cell',{name:'Nothing found'}).getAttribute('colspan'),'3')
  const dimensions = name => Promise.all([
    page.getByLabel(name+' file',{exact:true}).evaluate(el=>Number.parseFloat(getComputedStyle(el).minBlockSize)),
    page.getByRole('table',{name:name+' table',exact:true}).getByRole('columnheader').evaluate(el=>Number.parseFloat(getComputedStyle(el).paddingBlockStart)),
  ])
  const expected = {
    'Default inherited':[40,10], 'Compact inherited':[32,4.8],
    'Nested default inherited':[40,10], 'Default explicit':[40,10],
    'Nested compact inherited':[32,4.8], 'Compact explicit':[32,4.8], 'Compact under default':[32,4.8],
  }
  const actual = Object.fromEntries(await Promise.all(Object.keys(expected).map(async name=>[name,await dimensions(name)])))
  assert.deepEqual(actual,expected,'file min-height and table padding follow the nearest or explicit density')
},{viewport:{width:320,height:480}})
console.log('PASS workbench data: local files only, admission/rejections, disabled drag, native table semantics, stable DOM keys, local scroll, inherited and explicit density')
