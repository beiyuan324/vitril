import assert from 'node:assert/strict'

// Exercise the installed artifact in its own page. Never retain handles to
// the retired panel (not even as a waitForFunction result).
export async function verifyPopupCollection(browser, url) {
  const page = await browser.newPage({
    hasTouch: true, isMobile: true, viewport: { width: 393, height: 852 },
    deviceScaleFactor: 2, reducedMotion: 'reduce',
  })
  try {
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(6000)
    const cdp = await page.context().newCDPSession(page)
    await page.goto(url)
    await page.evaluate(() => { window.retired = [] })
    for (const [opener, closer, selector, modal] of [
      ['Details', 'Close', '[data-glass-popup][role=dialog]', false],
      ['Dialog', 'Done', '.glass-vue-dialog[role=dialog]', true],
    ]) {
      const trigger = page.getByRole('button', { name: opener, exact: true })
      for (let n = 0; n < 4; n++) {
        await trigger.tap()
        const close = page.getByRole('button', { name: closer, exact: true })
        await close.waitFor()
        await page.evaluate(({ selector, modal }) => {
          const panel = document.querySelector(selector)
          if (!panel || (getComputedStyle(document.body).pointerEvents === 'none') !== modal)
            throw Error('Incorrect popup or body lock: ' + selector)
          window.retired.push(new WeakRef(panel))
        }, { selector, modal })
        await close.tap()
        await page.locator(selector).waitFor({ state: 'detached' })
        assert.equal(await page.evaluate(() => getComputedStyle(document.body).pointerEvents === 'none'), false)
      }
    }
    // Allow touch compatibility events and the documented exit animation
    // tails to finish before probing collection outside the last JS turn.
    await page.waitForTimeout(1100)
    await cdp.send('HeapProfiler.collectGarbage')
    assert.deepEqual(await page.evaluate(() => [window.retired.length, window.retired.filter(ref => ref.deref()).length]),
      [8, 0], 'Installed consumer is retaining detached panels')
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}
