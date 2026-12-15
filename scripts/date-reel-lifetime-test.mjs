import assert from 'node:assert/strict'
import { checkComponentPage } from './component-test-page.mjs'

// Exercise a real consumer across changes in locale, bounds and mode.
// Count only formatter construction, never gate on cloud execution time.
await checkComponentPage('scripts/fixtures/date-reel-lifetime.mjs', async page => {
 const set = patch => page.evaluate(patch => window.configureReel(patch), patch)
 const wheel = name => page.getByRole('spinbutton', { name, exact: true })
 const labels = () => page.getByRole('spinbutton').evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')))
 const value = () => page.locator('input[name=date]').inputValue()
 const month = async locale => {
  const expected = await page.evaluate(locale =>
   new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(Date.UTC(2024, 1, 1)), locale)
  assert.equal(await wheel('Month').getAttribute('aria-valuetext'), expected)
 }
 const minuteCycle = async step => {
  await wheel('Minute').focus()
  await page.evaluate(() => {
   const formatter = Intl.DateTimeFormat
   let count = 0
   Intl.DateTimeFormat = new Proxy(formatter, { construct(target, args, type) {
    count++
    return Reflect.construct(target, args, type)
   } })
   window.finishMeasurement = () => { Intl.DateTimeFormat = formatter; return count }
  })
  for (let i = 1; i <= 60 / step; i++) {
   await page.keyboard.press('ArrowUp')
   assert.equal(await wheel('Minute').getAttribute('aria-valuenow'), String((30 + i * step) % 60))
  }
  assert.equal(await page.evaluate(() => window.finishMeasurement()), 0,
   'Minute keys must not rebuild locale-dependent formatters')
 }
 await month('en-US')
 assert.deepEqual(await labels(), ['Month', 'Day', 'Year', 'Hour', 'Minute', 'AM or PM'])
 await minuteCycle(5)
 assert.equal(await value(), '2000-02-29T09:30')
 await wheel('Year').press('End')
 assert.equal(await value(), '9999-02-28T09:30')
 await wheel('Year').press('Home')
 assert.equal(await value(), '0001-02-28T09:30')
 await wheel('Year').pressSequentially('2000')
 await wheel('Day').press('End')
 assert.equal(await value(), '2000-02-29T09:30')
 await set({ locale: 'de-DE', hourCycle: 24, minuteStep: 15 })
 await month('de-DE')
 assert.deepEqual(await labels(), ['Day', 'Month', 'Year', 'Hour', 'Minute'])
 await minuteCycle(15)
 await set({ mode: 'time', modelValue: '21:30', min: null, max: null, hourCycle: 12, minuteStep: 10 })
 assert.deepEqual(await labels(), ['Hour', 'Minute', 'AM or PM'])
 assert.equal(await wheel('Hour').getAttribute('aria-valuenow'), '9')
 await minuteCycle(10)
 assert.equal(await value(), '21:30')
 await set({ mode: 'date', modelValue: '2000-02-29', min: '1996-01-01', max: '2004-12-31', locale: '' })
 await page.evaluate(() => { document.documentElement.lang = 'tr-TR' })
 await month('tr-TR')
 assert.deepEqual(await labels(), ['Day', 'Month', 'Year'])
 await wheel('Year').press('Home')
 assert.equal(await value(), '1996-02-29')
 await wheel('Year').press('End')
 assert.equal(await value(), '2004-02-29')
})
console.log('PASS: date reel reuses locale data and handles mode, language, step, bounds and leap years.')
