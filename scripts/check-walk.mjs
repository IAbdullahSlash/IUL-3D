// Browser regressions that need a real scene, input handling and CSS layout.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { getBlockBPortals } from '../src/block-b-interior-layout.js'
import { campusNpcs } from '../src/campus-npcs.js'
import { indoorStops } from '../src/indoor-stops.js'
import { walkRooms } from '../src/block-b-navigation.js'
import { launchBrowser } from './browser.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const server = await createServer({ root, logLevel: 'warn', server: { hmr: false, watch: null, host: '127.0.0.1', port: 0 } })
let browser
try {
  await server.listen()
  browser = await launchBrowser()
  const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce', deviceScaleFactor: .65 })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(120_000)
  const tap = action => page.locator(`[data-action="${action}"]`).tap()
  const waitForWorld = world => page.waitForFunction(id => window.__atlasDebug?.activeWorld() === id, world)
  const openReception = async side => {
    const { spawn, heading } = getBlockBPortals().find(door => door.id === side).interior
    await page.goto(`${server.resolvedUrls.local[0]}#walk=${spawn.x},${spawn.y},${spawn.z},${heading},-0.105,4,block-b`)
    await page.waitForFunction(() => window.__atlasDebug?.complete)
    await waitForWorld('block-b')
    await page.locator('#walk-origin').waitFor()
    assert.match(await page.locator('#walk-origin').textContent(), /Reception/)
  }

  // Start with a cold indoor link. Visiting campus first would mask an empty cast.
  await openReception('west')
  await page.locator('#viewport').focus()
  await page.keyboard.down('s')
  try { await waitForWorld('campus') } finally { await page.keyboard.up('s') }
  await page.locator('#walk-origin').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => window.__atlasDebug.world.getObjectByName('Walk character')?.visible)
  await tap('open-walk-find')
  for (const { name, id } of campusNpcs) {
    await page.fill('#walk-find-query', name)
    assert.equal(await page.locator(`#walk-find-results [data-kind="npc"][data-id="${id}"]`).count(), 1, name)
  }
  await tap('close-walk-find')
  console.log(`West exit cleared the room label and Find returned all ${campusNpcs.length} characters.`)

  await openReception('east')
  await tap('open-walk-find')
  await page.fill('#walk-find-query', 'B139')
  await page.locator('#walk-find-results [data-kind="room"][data-id="B139"]').tap()
  await page.waitForFunction(() => window.__atlasDebug.walking.autoWalking)
  assert.match(await page.locator('#walk-remaining').textContent(), /B139 · Level 1/)
  assert.match(await page.locator('#walk-instruction').textContent(), /stairs up/)
  await page.keyboard.press('a')
  await page.locator('#walk-room-go').waitFor()
  await tap('walk-room-go')
  await page.waitForFunction(() => window.__atlasDebug.walking.autoWalking)
  await tap('clear-walk-guidance')
  assert.equal(await page.evaluate(() => window.__atlasDebug.walking.autoWalking), false)
  console.log('Room search, floor guidance, takeover, resume and cancel passed.')
  await tap('open-walk-find')
  await page.fill('#walk-find-query', 'Central Library')
  await page.locator('#walk-find-results [data-id="library"]').first().tap()
  await tap('walk-preview-go')
  await waitForWorld('campus')
  await page.waitForFunction(() => window.__atlasDebug.walking.autoWalking)
  assert.match(await page.locator('#walk-origin').textContent(), /Central Library/)
  await page.keyboard.press('a')
  await page.locator('#walk-room-go').waitFor()
  assert.equal(await page.locator('#walk-recover').isVisible(), false)
  await tap('walk-room-go')
  await page.waitForFunction(() => window.__atlasDebug.walking.autoWalking)
  await page.locator('#walk-room-go').waitFor({ state: 'hidden' })
  assert.match(await page.locator('#walk-origin').textContent(), /Central Library/)
  await tap('clear-walk-guidance')
  assert.equal(await page.evaluate(() => window.__atlasDebug.walking.autoWalking), false)
  console.log('Walk there crossed the east exit and followed the campus route.')

  await tap('choose-walk-route')
  await page.selectOption('#walk-from', 'gate')
  await page.selectOption('#walk-to', 'block-d')
  await tap('start-walk-route')
  await page.locator('#walk-recover').waitFor()
  await page.evaluate(() => document.fonts.ready)
  const sizes = [[320, 568], [360, 800], [390, 844], [480, 320], [568, 320], [667, 375], [844, 390], [768, 1024], [1280, 720]]
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    for (const expanded of [false, true]) {
      assert.equal(await page.locator('.walk-map-toggle').getAttribute('aria-expanded'), String(expanded))
      assert.deepEqual(await page.evaluate(layoutIssues), [], `${width} × ${height}, expanded = ${expanded}`)
      await tap('walk-minimap')
    }
  }
  assert.deepEqual(errors, [])
  console.log(`Gate 1 to Block D controls passed at ${sizes.length} sizes with both map sizes.`)
  await tap('open-walk-find')
  await page.fill('#walk-find-query', 'B017')
  await page.locator('#walk-find-results [data-kind="room"][data-id="B017"]').tap()
  await page.waitForFunction(() => window.__atlasDebug.walking.autoWalking)
  assert.match(await page.locator('#walk-instruction').textContent(), /Enter Block B/)
  assert.match(await page.locator('#walk-remaining').textContent(), /B017 · Ground floor/)
  await tap('clear-walk-guidance')
  assert.deepEqual(errors, [])
  console.log('An outdoor room trip replaced campus directions and picked a front door.')

  // Move to the apron, then let the actual controller cross the threshold
  // and continue inside. Node tests walk the long legs without rendering.
  const { exterior } = getBlockBPortals().find(door => door.id === 'east')
  assert.ok(await page.evaluate(({ exitSpawn, exitHeading }) =>
    window.__atlasDebug.walking.start(exitSpawn, exitHeading + Math.PI, .2), exterior))
  await tap('open-walk-find')
  await page.fill('#walk-find-query', 'B009')
  await page.locator('#walk-find-results [data-kind="room"][data-id="B009"]').tap()
  await waitForWorld('block-b')
  await page.waitForFunction(() => window.__atlasDebug.walking.autoWalking &&
    document.querySelector('#walk-instruction').textContent.includes('Walk to B009'))
  await tap('clear-walk-guidance')
  assert.equal(await page.evaluate(() => window.__atlasDebug.walking.autoWalking), false)
  assert.deepEqual(errors, [])
  console.log('The walker crossed the east entrance and continued automatically to B009.')

  // Pick a new interior while still in Block B. The first leg has local
  // coordinates. The automatic walk continues outside in campus coordinates.
  await tap('open-walk-find')
  await page.locator('#walk-find-filter [data-kind="room"]').tap()
  assert.equal(await page.locator('#walk-find-results button').count(), walkRooms.length + indoorStops.length)
  await page.fill('#walk-find-query', 'atrium opd')
  await page.locator('#walk-find-results [data-id="opd-atrium"]').tap()
  await waitForWorld('campus')
  await page.waitForFunction(() => window.__atlasDebug.walking.autoWalking &&
    document.querySelector('#walk-instruction').textContent.includes('OPD atrium'))
  await page.keyboard.press('a')
  await page.locator('#walk-room-go').waitFor()
  await tap('walk-room-go')
  await page.waitForFunction(() => window.__atlasDebug.walking.autoWalking)
  await tap('clear-walk-guidance')

  const library = indoorStops.find(stop => stop.code === 'library-reading')
  await page.evaluate(point => window.__atlasDebug.walking.start(point, 0, 0), library.point)
  await page.setViewportSize({ width: 360, height: 740 })
  await tap('open-walk-find')
  await page.fill('#walk-find-query', 'library reading')
  if (process.env.CAMPUS_CAPTURE_DIR) await page.screenshot({ path: process.env.CAMPUS_CAPTURE_DIR + '/find.png' })
  await page.locator('#walk-find-results [data-id="library-reading"]').tap()
  await page.waitForFunction(() => document.querySelector('#walk-instruction').textContent.includes('reached Reading room'))
  await page.locator('#walk-arrival-details').waitFor()
  await tap('walk-arrival-details')
  await page.locator('#walk-landmark-dialog').waitFor()
  assert.deepEqual(errors, [])
  console.log('Indoor search, automatic exit to the OPD route, resume and library arrival passed.')
} finally {
  await browser?.close()
  await server.close()
}

function layoutIssues() {
  const issues = []
  const panels = document.querySelectorAll(
    '.walk-origin, .walk-clock, .walk-buttons button, .walk-minimap, .walk-card, .walk-touch-hint, .credit',
  )
  const boxes = []
  for (const panel of panels) {
    const rect = panel.getBoundingClientRect()
    const name = panel.dataset.action || panel.className
    if (!rect.width || !rect.height || rect.left < 0 || rect.top < 0 || rect.right > innerWidth || rect.bottom > innerHeight)
      issues.push(`${name} is missing or outside the viewport`)
    for (const [other, box] of boxes) {
      if (rect.left < box.right && rect.right > box.left && rect.top < box.bottom && rect.bottom > box.top)
        issues.push(`${name} overlaps ${other}`)
    }
    boxes.push([name, rect])
  }
  for (const button of document.querySelectorAll('#walk-hud button')) {
    const { left, top, width, height } = button.getBoundingClientRect()
    if (width && !button.contains(document.elementFromPoint(left + width / 2, top + height / 2)))
      issues.push(`${button.dataset.action} is covered`)
  }
  return issues
}
