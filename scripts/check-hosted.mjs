// Desktop parts of the hosted checks (W27V.04–06, REL.04) and keyboard-only
// navigation, through public controls only. Run against dist/ or pass an HTTPS
// deployment URL: npm run check:hosted -- https://iul-3d.vercel.app/
// Headless software WebGL draws about one frame a second, so long walks use
// the public Jump control. Phone coverage still needs physical devices.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'
import { launchBrowser } from './browser.mjs'
import { createBlockBRouter } from '../src/block-b-navigation.js'
import { createBlockBInteriorSpace } from '../src/block-b-interior.js'
import { getBlockBPortals } from '../src/block-b-interior-layout.js'
import { decodeWalkView, encodeWalkView } from '../src/walk-viewpoints.js'

const [address] = process.argv.slice(2)
if (address) assert.equal(new URL(address).protocol, 'https:', 'Use an HTTPS deployment URL')
const root = fileURLToPath(new URL('../', import.meta.url))
const server = address ? null : await preview({ root, logLevel: 'warn', preview: { host: '127.0.0.1', port: 0 } })
const url = address || server.resolvedUrls.local[0]
const capture = process.env.CAMPUS_CAPTURE_DIR
const journalKey = 'iul.walk.journal.v1'
let browser, current
const log = (...a) => console.log(...a)

// JavaScript draws the page, so wait for the Walk button before the map overlay.
async function ready(page) {
  await page.locator('[data-action="walk"]').first().waitFor({ state: 'attached' })
  await page.locator('.map-loading').waitFor({ state: 'hidden' })
}
async function open(context) {
  const page = await context.newPage()
  current = page
  page.setDefaultTimeout(180_000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => { if (r.status() >= 400 && new URL(r.url()).origin === new URL(url).origin) errors.push(r.status() + ' ' + new URL(r.url()).pathname) })
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' })
  assert.ok(response.ok(), 'Server returned ' + response.status())
  await ready(page)
  assert.equal(await page.evaluate(() => '__atlasDebug' in window), false, 'production build')
  return { page, errors, response }
}
// Click the public control. Software WebGL can drop below one frame a second,
// which stalls Playwright's frame-based stability wait, so dispatch the click
// once the button is visible and enabled.
async function act(page, action) {
  const button = page.locator('[data-action="' + action + '"]').first()
  await button.waitFor({ state: 'visible' })
  await page.waitForFunction(b => !b.disabled, await button.elementHandle())
  await button.dispatchEvent('click')
}
const shot = async (page, name) => { if (capture) await page.screenshot({ path: capture + '/hosted-' + name + '.png' }) }
const text = (page, selector) => page.textContent(selector).then(t => t.trim())
async function walkMode(page) {
  await act(page, 'walk')
  await page.locator('#walk-hud').waitFor()
  // Battery saver keeps software rendering responsive; the flows are the same.
  await pause(page)
  await act(page, 'walk-settings')
  await page.selectOption('#walk-quality', 'battery')
  await act(page, 'close-walk-settings')
  await act(page, 'resume-walk')
}
// Opens the pause menu, reporting what is in the way if it does not open.
async function pause(page) {
  await act(page, 'walk-pause')
  const opened = await page.locator('#walk-pause-dialog[open]').waitFor({ timeout: 20_000 }).then(() => true, () => false)
  if (opened) return
  const state = await page.evaluate(() => ({ open: [...document.querySelectorAll('dialog[open]')].map(d => d.id), hud: !document.querySelector('#walk-hud').hidden, inert: document.querySelector('#walk-hud').inert, focus: document.activeElement?.id || document.activeElement?.dataset?.action }))
  throw new Error('Pause menu did not open: ' + JSON.stringify(state))
}
async function jump(page, placeId) {
  await pause(page)
  await act(page, 'open-walk-jump')
  await page.selectOption('#walk-jump-destination', placeId)
  await act(page, 'jump-walk')
  await page.locator('#walk-jump-dialog').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => !document.querySelector('dialog[open]') && !document.querySelector('#walk-hud').inert)
}
async function route(page, from, to, stairsFree = false) {
  await act(page, 'choose-walk-route')
  await page.selectOption('#walk-from', from)
  await page.selectOption('#walk-to', to)
  await page.locator('#walk-stairs-free').setChecked(stairsFree)
  await act(page, 'start-walk-route')
  await page.locator('#walk-guidance-panel').waitFor()
}
async function talkTo(page, name) {
  await page.locator('#walk-talk-prompt').filter({ hasText: name }).waitFor()
  await page.locator('#viewport').focus()
  await page.keyboard.press('e')
  await page.locator('#walk-talk-dialog[open]').waitFor()
}
const choose = (page, label) => page.locator('#walk-talk-options').getByRole('button', { name: label }).dispatchEvent('click')
// Jump beside a place, then let the public auto-walk cover the last metres to
// its entrance so the route session announces the arrival.
async function arrive(page, id, query) {
  await jump(page, id)
  const arrived = page.locator('#walk-arrival-details')
  if (await arrived.waitFor({ timeout: 15_000 }).then(() => true, () => false)) return
  log('  after the jump to', id + ':', await text(page, '#walk-instruction'), '·', await text(page, '#walk-remaining'))
  await find(page, query, 'place', id)
  await act(page, 'walk-preview-go')
  await arrived.waitFor({ timeout: 900_000 })
}
async function find(page, query, kind, id) {
  await act(page, 'open-walk-find')
  await page.fill('#walk-find-query', query)
  await page.locator(`#walk-find-results [data-kind="${kind}"][data-id="${id}"]`).first().dispatchEvent('click')
}

try {
  browser = await launchBrowser()
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: .6 })
  // CHECK_ONLY=keyboard runs just the keyboard section.
  const only = process.env.CHECK_ONLY
  let page, errors, response
  if (only !== 'keyboard') {
  // REL.04 · cold visit: a new profile loads the map, enters Walk, pauses and exits.
  ;({ page, errors, response } = await open(context))
  const html = response.headers()['cache-control'] ?? ''
  log('REL.04 cold visit:', response.status(), '· HTML cache-control:', html || '(none)')
  await walkMode(page)
  await shot(page, 'cold-walk')

  // W27V.04 · Gate 1 to Block D: decline Aisha once, then a guide, a detour and one arrival.
  const announced = []
  await page.exposeFunction('noteAnnouncement', t => announced.push(t))
  await page.evaluate(() => new MutationObserver(() => window.noteAnnouncement(document.querySelector('#announcer').textContent))
    .observe(document.querySelector('#announcer'), { childList: true, characterData: true, subtree: true }))
  await route(page, 'gate', 'block-d')
  assert.match(await text(page, '#walk-instruction'), /./)
  await talkTo(page, 'Aisha')
  await choose(page, 'How do I get to Block D?')
  await page.locator('#walk-talk-options').getByRole('button', { name: 'Maybe later' }).dispatchEvent('click')
  await page.locator('#walk-talk-dialog').waitFor({ state: 'hidden' })
  assert.doesNotMatch(await text(page, '#walk-instruction'), /Follow Aisha/, 'declining keeps the planned route')
  await talkTo(page, 'Aisha')
  await choose(page, 'How do I get to Block D?')
  await choose(page, 'Walk me there')
  await page.locator('#walk-instruction').filter({ hasText: 'Follow Aisha' }).waitFor()
  assert.ok(await page.locator('[data-action="walk-solo"]').isVisible(), 'Go solo offered with a guide')
  await shot(page, 'guide')
  await jump(page, 'cafeteria') // the detour
  await page.locator('#walk-instruction').filter({ hasText: /./ }).waitFor()
  assert.match(await text(page, '#walk-remaining'), /m remaining/, 'directions resume from the canteen')
  assert.match(await text(page, '#walk-origin'), /To Block D/)
  await arrive(page, 'block-d', 'Block D')
  await page.locator('#walk-arrival-details').waitFor()
  assert.match(await text(page, '#walk-instruction'), /reached Block D/)
  await act(page, 'walk-arrival-details')
  await page.locator('#walk-landmark-dialog[open]').waitFor()
  assert.match(await text(page, '#walk-landmark-title'), /Block D/)
  await shot(page, 'arrival')
  await page.keyboard.press('Escape')
  const arrivals = announced.filter(t => /reached Block D/.test(t))
  assert.equal(arrivals.length, 1, 'one arrival announcement: ' + announced.join(' | '))
  log('W27V.04 Gate 1 → Block D: declined, guided by Aisha, detoured via the canteen, one arrival with place details.')

  // W27V.05 · Block B: room search picks a front door, the B139 link restores
  // Level 1, and a trip to the OPD leaves by a front door.
  await act(page, 'clear-walk-guidance')
  // Plan every modeled room from two sides of campus. Each plan must enter by a
  // front entrance, and between them both entrances must be used.
  const doors = new Set()
  for (const start of ['gate', 'opd']) {
    await jump(page, start)
    for (const code of ['B008', 'B009', 'B017', 'B115', 'B117', 'B139']) {
      await find(page, code, 'room', code)
      await page.locator('#walk-instruction').filter({ hasText: /Enter Block B · / }).waitFor()
      const door = (await text(page, '#walk-instruction')).replace('Enter Block B · ', '')
      assert.match(door, /^(West|East) Entrance$/, 'a front entrance for ' + code)
      doors.add(door)
      await page.keyboard.press('w') // a step takes over the automatic walk
      await act(page, 'clear-walk-guidance')
    }
  }
  assert.equal(doors.size, 2, 'both front entrances used: ' + [...doors].join(', '))
  log('W27V.05 six rooms planned from Gate 1 and from the OPD, through', [...doors].join(' and '))
  const router = createBlockBRouter(createBlockBInteriorSpace())
  const room = router.route(getBlockBPortals()[0].interior.spawn, 'B139').path.at(-1)
  const indoor = { x: room.x, y: room.y, z: room.z, heading: 1, pitch: -.12, zoom: 4, world: 'block-b' }
  await page.evaluate(encoded => { location.hash = new URLSearchParams({ walk: encoded }).toString() }, encodeWalkView(indoor))
  await page.locator('#walk-origin').filter({ hasText: /Level 1.*B139/ }).waitFor()
  await shot(page, 'b139')
  await find(page, 'OPD atrium', 'room', 'opd-atrium')
  await page.locator('#walk-instruction').filter({ hasText: /Leave Block B · / }).waitFor()
  const exitDoor = (await text(page, '#walk-instruction')).replace('Leave Block B · ', '')
  assert.ok(doors.has(exitDoor), 'leaves by a front entrance, not ' + exitDoor)
  log('W27V.05 B139 share link restored Level 1; the OPD trip leaves by the', exitDoor)
  await act(page, 'clear-walk-guidance')

  // W27V.06 · stair warnings and hostel endpoints, journal privacy, replay and export.
  await jump(page, 'gate')
  await route(page, 'gate', 'opd', true)
  await act(page, 'open-walk-find')
  for (const [code, query] of [['exam-lobby', 'exam lobby'], ['hospital-lobby', 'hospital entrance']]) {
    await page.fill('#walk-find-query', query)
    await page.locator(`#walk-find-results [data-kind="room"][data-id="${code}"]`).dispatchEvent('click')
    assert.match(await text(page, '#walk-find-status'), /entrance has stairs/)
  }
  await page.fill('#walk-find-query', 'OPD atrium')
  await page.locator('#walk-find-results [data-kind="room"][data-id="opd-atrium"]').dispatchEvent('click')
  await page.locator('#walk-instruction').filter({ hasText: 'OPD atrium' }).waitFor()
  await act(page, 'clear-walk-guidance')
  await route(page, 'gate', 'girls-hostel')
  await arrive(page, 'girls-hostel', 'Girls Hostel')
  await act(page, 'walk-arrival-details')
  assert.match(await text(page, '#walk-landmark-description'), /route ends outside\. Ask hostel staff/)
  await page.keyboard.press('Escape')
  await act(page, 'clear-walk-guidance')
  log('W27V.06 both lobby stair warnings and the hostel visitor note shown.')

  await pause(page)
  await act(page, 'walk-journal')
  assert.equal(await page.isChecked('#walk-remember'), false)
  await page.locator('#walk-outings [data-action="start-outing"]').first().dispatchEvent('click')
  await page.locator('#walk-remaining').filter({ hasText: 'Stop 1 of 2' }).waitFor()
  assert.equal(await page.evaluate(k => localStorage.getItem(k), journalKey), null, 'nothing stored without consent')
  await pause(page)
  await act(page, 'walk-spots')
  await act(page, 'share-walk-spot')
  const link = new URL(await page.inputValue('#walk-share-link'))
  // A share link holds exactly one walk view and nothing else.
  assert.deepEqual([...new URLSearchParams(link.hash.slice(1)).keys()], ['walk'], 'only the walk view in the hash')
  assert.equal(link.search, '', 'no query in a share link')
  const shared = decodeWalkView(new URLSearchParams(link.hash.slice(1)).get('walk'))
  assert.ok(shared && Object.keys(shared).every(k => ['x', 'y', 'z', 'heading', 'pitch', 'zoom', 'world'].includes(k)), 'only position and view fields')
  await act(page, 'close-walk-spots') // closing a walk dialog resumes walking
  await pause(page)
  await act(page, 'walk-journal')
  await page.locator('#walk-remember').check()
  assert.ok(await page.evaluate(k => localStorage.getItem(k), journalKey), 'stored after opting in')
  await act(page, 'reset-journal')
  assert.equal(await page.evaluate(k => localStorage.getItem(k), journalKey), null, 'Clear journal erases storage')
  assert.equal(await page.isChecked('#walk-remember'), false)
  await act(page, 'close-walk-journal')
  await page.locator('#walk-pause-dialog[open]').waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {})
  if (!await page.locator('#walk-pause-dialog[open]').count()) await pause(page)
  log('W27V.06 journal: no storage without consent, none in share links, cleared on reset.')

  // Record on the open ground, where walking forward is never blocked by a wall.
  await act(page, 'resume-walk')
  await jump(page, 'ground')
  await pause(page)
  await act(page, 'walk-spots')
  await act(page, 'record-walk')
  await page.locator('#walk-pause-dialog').waitFor({ state: 'hidden' })
  await page.locator('#viewport').focus()
  // Jog with repeated keydowns, as a held key sends. Walk resumes on the next
  // drawn frame after a dialog closes, which software WebGL can delay by
  // seconds, and a single keydown sent while paused is ignored.
  await page.keyboard.down('Shift')
  for (let t = 0; t < 30_000; t += 500) {
    await page.keyboard.down('w')
    await page.waitForTimeout(500)
  }
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await pause(page)
  await act(page, 'walk-spots')
  await act(page, 'record-walk')
  assert.match(await text(page, '#walk-spots-status'), /ready to replay/, 'recorded at least 2 m')
  await act(page, 'replay-walk')
  await page.locator('#walk-replay-bar').waitFor()
  await act(page, 'cancel-walk-replay')
  await page.locator('#walk-replay-bar').waitFor({ state: 'hidden' })
  await pause(page)
  await act(page, 'walk-exit')
  await page.locator('#walk-hud').waitFor({ state: 'hidden' })
  await act(page, 'about')
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 300_000 }), act(page, 'export')])
  const glb = await readFile(await download.path())
  assert.equal(glb.subarray(0, 4).toString(), 'glTF', 'a binary glTF')
  assert.equal(glb.readUInt32LE(8), glb.length, 'declared length matches')
  await page.keyboard.press('Escape')
  log('W27V.06 recorded, replayed and ended a walk; exported a valid', (glb.length / 1e6).toFixed(1), 'MB GLB.')
  assert.deepEqual(errors, [], 'no page errors or failed requests')

  // REL.04 · returning visit in the same profile: nothing left over.
  // Builds before the share-link fix kept #walk= in the address after leaving
  // Walk (check:phone covers the reload). A returning visitor opens the plain address.
  log('REL.04 address after leaving Walk:', new URL(page.url()).hash ? 'still has the shared #walk hash' : 'clean')
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await ready(page)
  const leftover = await page.evaluate(k => ({ walking: !document.querySelector('#walk-hud').hidden, journal: localStorage.getItem(k), dialogs: document.querySelectorAll('dialog[open]').length }), journalKey)
  assert.deepEqual(leftover, { walking: false, journal: null, dialogs: 0 })
  await walkMode(page)
  log('REL.04 returning visit: map, no stale walk, dialog or journal; Walk enters again.')
  await page.close()
  }

  // Keyboard only: reach Walk from the page, move, talk, pause and leave without a pointer.
  ;({ page, errors } = await open(context))
  const focused = () => page.evaluate(() => { const a = document.activeElement; return a?.dataset?.action || a?.id || a?.tagName })
  let reached = false
  for (let i = 0; i < 60 && !reached; i++) {
    await page.keyboard.press('Tab')
    reached = (await focused()) === 'walk'
  }
  assert.ok(reached, 'Walk is reachable with Tab')
  await page.keyboard.press('Enter')
  await page.locator('#walk-hud').waitFor()
  assert.equal(await focused(), 'viewport', 'focus moves to the 3D view')
  await page.keyboard.press('r')
  await page.locator('#walk-route-picker[open]').waitFor()
  assert.equal(await focused(), 'walk-to', 'route picker opens on the destination (the start defaults to here)')
  await page.keyboard.press('Escape')
  await page.locator('#walk-route-picker').waitFor({ state: 'hidden' })
  assert.equal(await focused(), 'viewport', 'Escape returns to the view')
  // Plan Gate 1 to Block D: the two selects are set directly (native dropdown
  // keys vary by browser), then Tab reaches Start directions.
  await page.keyboard.press('r')
  await page.locator('#walk-route-picker[open]').waitFor()
  await page.selectOption('#walk-from', 'gate')
  await page.selectOption('#walk-to', 'block-d')
  for (let i = 0; i < 8 && (await focused()) !== 'start-walk-route'; i++) await page.keyboard.press('Tab')
  assert.equal(await focused(), 'start-walk-route', 'Start directions reachable with Tab')
  await page.keyboard.press('Enter')
  await page.locator('#walk-route-picker').waitFor({ state: 'hidden' })
  assert.equal(await focused(), 'viewport', 'directions return focus to the view')
  await talkTo(page, 'Aisha')
  assert.equal(await page.evaluate(() => !!document.activeElement.closest('#walk-talk-options')), true, 'talk focuses a choice')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => !!document.activeElement.closest('#walk-talk-dialog')), true, 'focus stays in the dialog')
  await page.keyboard.press('Escape')
  assert.equal(await focused(), 'viewport')
  await page.keyboard.press('f')
  await page.locator('#walk-find-dialog[open]').waitFor()
  assert.equal(await focused(), 'walk-find-query')
  await page.keyboard.type('library')
  await page.keyboard.press('Tab')
  for (let i = 0; i < 6 && (await focused()) !== 'walk-find-pick'; i++) await page.keyboard.press('Tab')
  assert.equal(await focused(), 'walk-find-pick', 'results reachable with Tab')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape') // Esc in the view pauses
  await page.locator('#walk-pause-dialog[open]').waitFor()
  assert.equal(await focused(), 'resume-walk', 'pause menu focuses Resume')
  for (let i = 0; i < 20 && (await focused()) !== 'walk-exit'; i++) await page.keyboard.press('Tab')
  assert.equal(await focused(), 'walk-exit', 'Exit Walk mode reachable with Tab')
  await page.keyboard.press('Enter')
  await page.locator('#walk-hud').waitFor({ state: 'hidden' })
  assert.equal(await focused(), 'walk', 'focus returns to the Walk button')
  assert.deepEqual(errors, [])
  log('Keyboard only: reached Walk, opened route, talk and Find, paused and exited, with focus returned each time.')
} catch (error) {
  // Show what was on screen when a step failed.
  if (current && !current.isClosed()) {
    const state = await current.evaluate(() => ({
      open: [...document.querySelectorAll('dialog[open]')].map(d => d.id),
      instruction: document.querySelector('#walk-instruction')?.textContent,
      message: document.querySelector('#walk-message')?.hidden ? '' : document.querySelector('#walk-message')?.textContent,
      focus: document.activeElement?.id || document.activeElement?.dataset?.action,
    })).catch(() => null)
    console.error('State at failure:', JSON.stringify(state))
    if (capture) await current.screenshot({ path: capture + '/hosted-failure.png' }).catch(() => {})
  }
  throw error
} finally {
  await browser?.close()
  await server?.close()
}
