// Run against a production build. Verify movement via the same share links a
// visitor gets, without enabling dev hooks or relying on exact render times.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'
import { decodeWalkView } from '../src/walk-viewpoints.js'
import { launchBrowser } from './browser.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const server = await preview({ root, logLevel: 'warn', preview: { host: '127.0.0.1', port: 0 } })
const capture = process.env.CAMPUS_CAPTURE_DIR
let browser
try {
  browser = await launchBrowser()
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: .65,
    isMobile: true, hasTouch: true, reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(120_000)
  const errors = []
  page.on('pageerror', error => { errors.push(error.message); console.error(error.message) })
  const tap = action => page.locator('[data-action="' + action + '"]').first().tap()
  const shot = async name => {
    if (capture) await page.screenshot({ path: capture + '/phone-' + name + '.png' })
  }
  async function spot() {
    await tap('walk-pause')
    await tap('walk-spots')
    await tap('share-walk-spot')
    const url = new URL(await page.inputValue('#walk-share-link'))
    const view = decodeWalkView(new URLSearchParams(url.hash.slice(1)).get('walk'))
    assert.ok(view, 'valid share link')
    await tap('close-walk-spots')
    return view
  }
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('.map-loading').waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(() => '__atlasDebug' in window), false)
  await tap('walk')
  await page.locator('#walk-hud').waitFor()
  const start = await spot()
  await tap('walk-pause')
  await tap('walk-settings')
  await page.locator('#walk-comfort').check()
  await page.selectOption('#walk-quality', 'battery')
  assert.match(await page.textContent('#walk-quality-status'), /Battery saver is fixed/)
  await page.locator('.walk-timing summary').tap()
  await tap('walk-timing')
  assert.match(await page.textContent('#walk-timing-result'), /Resume walking/)
  await tap('close-walk-settings')
  await tap('resume-walk')
  console.log('Production Walk started with comfort view, reduced motion and Battery saver.')

  // Deliver two simultaneous touch contacts to Chromium, including release.
  const cdp = await page.context().newCDPSession(page)
  const send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const move = { id: 1, x: 76, y: 440 }
  await send('touchStart', { ...move, y: 495 })
  await page.locator('#walk-stick').waitFor()
  await send('touchMove', move)
  await send('touchStart', move, { id: 2, x: 265, y: 450 })
  await send('touchMove', move, { id: 2, x: 310, y: 450 })
  await page.waitForFunction(() => parseFloat(document.querySelector('#walk-stick').style.getPropertyValue('--stick-y')) < -5)
  await page.evaluate(() => new Promise(resolve => {
    let ticks = 0
    const start = performance.now()
    function tick(t) {
      if (++ticks >= 8 && t - start >= 1100) resolve()
      else requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  }))
  await shot('stick')
  await send('touchEnd')
  await page.locator('#walk-stick').waitFor({ state: 'hidden' })
  const end = await spot()
  const distance = Math.hypot(end.x - start.x, end.z - start.z)
  assert.ok(distance > .4, 'the joystick must move the walker')
  console.log('Two-thumb input and release passed. Walked ' + distance.toFixed(1) + ' m.')

  await tap('walk-pause')
  await tap('walk-settings')
  assert.ok(await page.isChecked('#walk-comfort'))
  await tap('walk-timing')
  const result = await page.textContent('#walk-timing-result')
  assert.match(result, /fps .*Median frame .*95th percentile/)
  assert.doesNotMatch(result, /Resume walking/)
  await page.locator('.walk-timing').scrollIntoViewIfNeeded()
  await shot('timing')
  await tap('close-walk-settings')
  await tap('resume-walk')
  await tap('open-walk-find')
  for (const [width, height] of [[320, 568], [568, 320]]) {
    await page.setViewportSize({ width, height })
    for (const [kind, count] of [['npc', 11], ['room', 24]]) {
      const button = page.locator('#walk-find-filter [data-kind="' + kind + '"]')
      await button.tap()
      assert.equal(await button.getAttribute('aria-pressed'), 'true')
      const choices = page.locator('#walk-find-results button')
      assert.equal(await choices.count(), count)
      await choices.last().scrollIntoViewIfNeeded()
      const box = await choices.last().boundingBox()
      assert.ok(box.x >= 0 && box.x + box.width <= width && box.y >= 0 && box.y + box.height <= height)
    }
    await shot('find-' + width)
  }
  assert.deepEqual(errors, [])
  console.log('Frame statistics and both phone orientations passed for 11 people and 24 indoor destinations.')
} finally {
  await browser?.close()
  await server.close()
}
