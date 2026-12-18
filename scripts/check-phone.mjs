// Run against a production build. Verify movement via the same share links a
// visitor gets, without enabling dev hooks or relying on exact render times.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import { preview } from 'vite'
import { decodeWalkView, encodeWalkView } from '../src/walk-viewpoints.js'
import { createBlockBInteriorSpace } from '../src/block-b-interior.js'
import { createBlockBRouter } from '../src/block-b-navigation.js'
import { getBlockBPortals } from '../src/block-b-interior-layout.js'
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
  const [download] = await Promise.all([page.waitForEvent('download'), tap('download-walk-timing')])
  const report = JSON.parse(await readFile(await download.path(), 'utf8'))
  assert.equal(report.format, 'iul-walk-performance-v1')
  assert.equal(report.profiles.length, 1)
  assert.equal(report.profiles[0].tier, 'battery')
  assert.ok(report.count > 0 && report.p95 >= report.median)
  if (process.env.VITE_CAMPUS_REVISION) assert.equal(report.revision, process.env.VITE_CAMPUS_REVISION)
  if (capture) await download.saveAs(capture + '/chromium-timing.json')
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
  await tap('close-walk-find')
  await page.setViewportSize({ width: 390, height: 844 })
  const router = createBlockBRouter(createBlockBInteriorSpace())
  const room = router.route(getBlockBPortals()[0].interior.spawn, 'B139').path.at(-1)
  const indoor = { x: room.x, y: room.y, z: room.z, heading: 1, pitch: -.12, zoom: 4, world: 'block-b' }
  // Open the seven-field interior link, then the original six-field link.
  // Compare the actual restored camera through the public Share action.
  for (const view of [indoor, start]) {
    await page.evaluate(encoded => { location.hash = new URLSearchParams({ walk: encoded }).toString() }, encodeWalkView(view))
    const label = page.locator('#walk-origin')
    if (view.world) await label.filter({ hasText: /Level 1.*B139/ }).waitFor()
    else await label.waitFor({ state: 'hidden' })
    assert.equal(new URL(page.url()).hash, '', 'an opened share link leaves the address')
    const restored = await spot()
    assert.equal(restored.world, view.world)
    for (const key of ['x', 'y', 'z', 'heading', 'pitch', 'zoom']) {
      assert.ok(Math.abs(restored[key] - view[key]) < .001, key + ' did not survive link restoration')
    }
  }
  // The same link opens again in the same tab, and leaving Walk then reloading returns to the map.
  await tap('walk-pause')
  await tap('walk-exit')
  await page.locator('#walk-hud').waitFor({ state: 'hidden' })
  await page.evaluate(encoded => { location.hash = new URLSearchParams({ walk: encoded }).toString() }, encodeWalkView(start))
  await page.locator('#walk-hud').waitFor()
  await tap('walk-pause')
  await tap('walk-exit')
  await page.reload()
  await page.locator('.map-loading').waitFor({ state: 'hidden' })
  assert.ok(await page.locator('#walk-hud').isHidden(), 'a reload after leaving Walk shows the map')
  console.log('Production app restored both Block B Level 1 and original campus share links.')
  assert.deepEqual(errors, [])
  console.log('Frame statistics and both phone orientations passed for 11 people and 24 indoor destinations.')
} finally {
  await browser?.close()
  await server.close()
}
