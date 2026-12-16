// Public interface only. Run against dist/ or pass a Vercel URL and the
// expected Git revision. No development hooks or authentication bypasses.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'
import { launchBrowser } from './browser.mjs'

const [address, revision] = process.argv.slice(2)
const expected = revision || process.env.VITE_CAMPUS_REVISION || process.env.VERCEL_GIT_COMMIT_SHA
if (address) {
  assert.equal(new URL(address).protocol, 'https:', 'Use an HTTPS deployment URL')
  assert.match(expected ?? '', /^[0-9a-f]{7,40}$/i, 'Pass the expected commit after the URL')
}
const capture = process.env.CAMPUS_CAPTURE_DIR
const root = fileURLToPath(new URL('../', import.meta.url))
const server = address ? null : await preview({ root, logLevel: 'warn', preview: { host: '127.0.0.1', port: 0 } })
let browser
try {
  const url = new URL(address || server.resolvedUrls.local[0])
  url.searchParams.set('walkCheck', '1')
  browser = await launchBrowser()
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1,
  })
  const errors = []
  page.setDefaultTimeout(120_000)
  page.on('pageerror', err => errors.push(err.message))
  page.on('response', res => {
    if (res.status() >= 400 && new URL(res.url()).origin === url.origin) errors.push(res.status() + ' ' + new URL(res.url()).pathname)
  })
  const tap = action => page.locator('[data-action="' + action + '"]').first().tap()
  const shot = async name => {
    if (capture) await page.screenshot({ path: capture + '/field-' + name + '.png' })
  }
  const response = await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  assert.ok(response.ok(), 'Server returned ' + response.status())
  assert.equal(new URL(page.url()).origin, url.origin, 'Redirected away from the selected deployment')
  await page.locator('#walk-field').waitFor()
  await page.locator('.map-loading').waitFor({ state: 'hidden' })
  assert.equal(await page.evaluate(() => '__atlasDebug' in window), false)
  assert.ok(await page.locator('#walk-timing-result').isHidden())
  assert.equal(await page.inputValue('#walk-quality'), 'auto')
  await shot('start')
  await tap('walk-field-start')
  await page.locator('#walk-remaining').filter({ hasText: 'Stop 1 of 4' }).waitFor()
  const remaining = async () => parseInt(await page.textContent('#walk-remaining'))
  const before = await remaining()
  assert.ok(before > 0)
  console.log('Started the public Gate 1 test in Auto. Distance to canteen', before, 'm.')
  await page.waitForFunction(start => parseInt(document.querySelector('#walk-remaining').textContent) < start - 3, before)
  await page.setViewportSize({ width: 844, height: 390 })
  await shot('landscape')
  const duration = Number(process.env.CAMPUS_SAMPLE_SECONDS || 0)
  assert.ok(Number.isFinite(duration) && duration >= 0 && duration <= 900, 'Sample for up to 900 seconds')
  if (duration > 0) await page.waitForTimeout(duration * 1000)
  await tap('walk-pause')
  await tap('walk-settings')
  assert.ok(await page.locator('#walk-field').isHidden())
  if (await page.locator('[data-action="download-walk-timing"]').isHidden()) await tap('walk-timing')
  await page.locator('#walk-timing-result').scrollIntoViewIfNeeded()
  await shot('measured')
  const [download] = await Promise.all([page.waitForEvent('download'), tap('download-walk-timing')])
  const result = JSON.parse(await readFile(await download.path(), 'utf8'))
  assert.equal(result.format, 'iul-walk-performance-v1')
  assert.equal(result.periods.reduce((n, p) => n + p.count, 0), result.count)
  assert.ok(result.profiles.length && result.profiles.every(p => p.mode === 'auto'))
  if (expected) assert.ok(result.revision?.startsWith(expected), 'Unexpected revision ' + result.revision)
  if (capture) await download.saveAs(capture + '/field-browser.json')
  console.log('Checked build', result.revision, 'for', result.seconds, 'active seconds.', result.profiles)
  await tap('close-walk-settings')
  await tap('resume-walk')
  await page.setViewportSize({ width: 390, height: 844 })
  await tap('choose-walk-route')
  await page.selectOption('#walk-from', 'gate')
  await page.selectOption('#walk-to', 'opd')
  await page.locator('#walk-stairs-free').check()
  await tap('start-walk-route')
  await page.locator('#walk-remaining').filter({ hasText: 'Stairs-free' }).waitFor()
  console.log('Gate 1 to OPD active in stairs-free mode.')
  await tap('open-walk-find')
  for (const [code, query] of [['exam-lobby', 'exam lobby'], ['hospital-lobby', 'hospital entrance']]) {
    await page.fill('#walk-find-query', query)
    await page.locator('#walk-find-results [data-kind="room"][data-id="' + code + '"]').tap()
    assert.match(await page.textContent('#walk-find-status'), /entrance has stairs/)
  }
  await shot('stairs')
  await page.fill('#walk-find-query', 'OPD atrium')
  await page.locator('#walk-find-results [data-kind="room"][data-id="opd-atrium"]').tap()
  await page.locator('#walk-instruction').filter({ hasText: 'OPD atrium' }).waitFor()
  assert.deepEqual(errors, [])
  console.log('Portrait, landscape, both stair warnings and the OPD atrium route passed.')
} finally {
  await browser?.close()
  await server?.close()
}
