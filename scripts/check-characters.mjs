// Exercise the character pilot in the actual HUD and collision scene.
// The station changes below skip long stretches of road on software WebGL.
// The continuous walk is simulated separately in the Node tests.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { launchBrowser } from './browser.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const server = await createServer({ root, logLevel: 'warn', server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } })
const capture = process.env.CAMPUS_CAPTURE_DIR
let browser
try {
  await server.listen()
  browser = await launchBrowser()
  const page = await browser.newPage({
    viewport: { width: 1024, height: 700 }, hasTouch: true, reducedMotion: 'reduce', deviceScaleFactor: .65,
  })
  page.setDefaultTimeout(60_000)
  const errors = []
  page.on('pageerror', error => { console.error(error.message); errors.push(error.message) })
  const tap = action => page.locator('[data-action="' + action + '"]').tap()
  const choose = label => page.locator('#walk-talk-options').getByRole('button', { name: label }).tap()
  const waitForText = (selector, text) => page.waitForFunction(([id, value]) =>
    document.querySelector(id)?.textContent.includes(value), [selector, text])
  const shot = async name => {
    if (capture) await page.screenshot({ path: capture + '/' + name + '.png' })
  }
  const position = async (x, z) => {
    assert.ok(await page.evaluate(([x, z]) => window.__atlasDebug.walking.start([x, z], 2.077, 1), [x, z]))
  }
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__atlasDebug?.complete, null, { timeout: 180_000 })
  await tap('walk')
  await page.evaluate(() => {
    const hour = document.querySelector('#walk-hour')
    hour.value = '12'
    hour.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await tap('choose-walk-route')
  await page.selectOption('#walk-from', 'gate')
  await page.selectOption('#walk-to', 'block-d')
  await tap('start-walk-route')
  await page.locator('#walk-recover').waitFor()
  await page.waitForFunction(() => window.__atlasDebug.world.getObjectByName('Walk character')?.visible)
  await shot('gate')
  await waitForText('#walk-talk-prompt', 'Aisha')
  await page.locator('#viewport').focus()
  await page.keyboard.press('e')
  await page.locator('#walk-talk-dialog').waitFor()
  await page.locator('#walk-talk-portrait').evaluate(img => img.decode())
  await shot('talk')
  for (const [width, height] of [[320, 568], [568, 320], [1024, 700]]) {
    await page.setViewportSize({ width, height })
    const dialog = page.locator('#walk-talk-dialog')
    const box = await dialog.boundingBox()
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height)
    if (width > height) assert.ok(box.x + box.width < width / 2, 'leave Aisha visible on the right at Gate 1')
    else assert.ok(box.y > height / 4, 'the choices leave the top of the view free')
    const replies = dialog.locator('#walk-talk-options button')
    await replies.last().scrollIntoViewIfNeeded()
    assert.ok(await replies.last().evaluate(el => el.getBoundingClientRect().bottom <= window.innerHeight))
    await dialog.evaluate(el => { el.scrollTop = 0 })
    await shot('talk-' + width)
  }
  await choose('How do I get to Block D?')
  await choose('Maybe later')
  await page.locator('#walk-talk-dialog').waitFor({ state: 'hidden' })
  assert.match(await page.locator('#walk-origin').textContent(), /Block D/)
  await tap('walk-interact')
  await waitForText('#walk-talk-line', 'Welcome back')
  await choose('How do I get to Block D?')
  await choose('Show the way')
  await page.locator('#walk-recover').waitFor()
  assert.equal(await page.locator('#walk-solo').isVisible(), false)
  await tap('walk-interact')
  await choose('How do I get to Block D?')
  await choose('Walk me there')
  await waitForText('#walk-instruction', 'Follow Aisha')
  assert.equal(await page.locator('#walk-escort').isVisible(), false)
  assert.equal(await page.locator('#walk-recover').isVisible(), false)
  await shot('guide')
  console.log('Gate 1 greeting, keyboard, portrait, cancel, return visit, directions and escort passed.')

  for (const [width, height] of [[320, 568], [568, 320], [1024, 700]]) {
    await page.setViewportSize({ width, height })
    const snapshot = await page.evaluate(() => {
      const { walking, motion, quality, metrics } = window.__atlasDebug
      const sample = motion()
      return { view: walking.snapshot.zoom ? 'third' : 'first', tier: quality().name, pace: sample?.pace,
        world: sample?.world, updateMs: metrics().updateMs, seed: 7 }
    })
    console.log(width, height, snapshot)
    assert.equal(snapshot.world, 'campus')
    assert.ok(await page.locator('#walk-solo').isVisible())
    const covered = await page.evaluate(() => Array.from(document.querySelectorAll('#walk-hud button'))
      .filter(button => {
        const { left, top, width, height } = button.getBoundingClientRect()
        return width && !button.contains(document.elementFromPoint(left + width / 2, top + height / 2))
      }).map(button => button.dataset.action))
    assert.deepEqual(covered, [], 'covered controls at ' + width)
    await shot('guide-' + width)
  }
  // Fall back behind the gate, far enough to leave the guide waiting. A visitor
  // who has gone ahead along the route instead is caught up with, not waited for.
  await position(-202.364, -37.782)
  await waitForText('#walk-instruction', 'Aisha is waiting')
  assert.equal(await page.locator('#walk-solo').textContent(), 'Resume from here')
  await shot('waiting')
  await tap('walk-solo')
  await page.locator('#walk-recover').waitFor()
  assert.equal(await page.locator('#walk-solo').isVisible(), false)
  assert.match(await page.locator('#walk-origin').textContent(), /Block D/)
  // Rejoin on the final approach, then enter the arrival radius.
  await position(-60, 66.28)
  await page.waitForFunction(() => /^\d+ m/.test(document.querySelector('#walk-remaining').textContent)
    && parseInt(document.querySelector('#walk-remaining').textContent) < 12)
  await position(-62.8, 71.8)
  await page.locator('#walk-arrival-details').waitFor()
  assert.match(await page.locator('#walk-instruction').textContent(), /reached Block D/)
  await shot('arrived')
  assert.deepEqual(errors, [])
  console.log('Guide wait, resume on foot and arrival with place details passed.')
  await tap('walk-pause')
  await tap('walk-settings')
  for (const id of ['crowd-8', 'crowd-3', 'player']) {
    await page.selectOption('#walk-outfit', id)
    await page.waitForFunction(id => {
      const figures = window.__atlasDebug.world.getObjectsByProperty('name', 'Walk character')
      return figures.length === 1 && figures[0].userData.outfit === id && figures[0].visible
    }, id)
  }
  await tap('close-walk-settings')
  await tap('walk-journal')
  assert.equal(await page.isChecked('#walk-remember'), false)
  await page.check('#walk-remember')
  await shot('journal')
  const activity = page.locator('#walk-outings button[data-host="sana"]')
  await activity.tap()
  await waitForText('#walk-remaining', 'Stop 1 of 2')
  await tap('walk-pause')
  await tap('walk-journal')
  assert.equal(await activity.textContent(), 'Pause activity')
  await activity.tap()
  assert.equal(await activity.textContent(), 'Resume activity')
  await activity.tap()
  await waitForText('#walk-remaining', 'Stop 1 of 2')
  await tap('walk-pause')
  await tap('walk-journal')
  await tap('reset-journal')
  assert.equal(await page.isChecked('#walk-remember'), false)
  assert.equal(await page.evaluate(() => localStorage.getItem('iul.walk.journal.v1')), null)
  await tap('close-walk-journal')
  await tap('resume-walk')
  assert.deepEqual(errors, [])
  console.log('Both avatar rigs, journal opt-in, activity start, pause, resume and reset passed.')
} finally {
  await browser?.close()
  await server.close()
}
