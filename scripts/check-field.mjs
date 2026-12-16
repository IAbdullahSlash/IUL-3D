// Verify the offline sheet without writing any trial results to the repo.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createWalkTiming } from '../src/walk-timing.js'
import { launchBrowser } from './browser.mjs'

const browser = await launchBrowser()
try {
  const page = await browser.newPage({ offline: true, acceptDownloads: true })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const url = 'https://atlas.test/checks'
  const body = await readFile(new URL('../docs/walk-field-checks.html', import.meta.url))
  await page.route(url, route => route.fulfill({ body, contentType: 'text/html' }))
  page.on('request', req => { if (req.url() !== url) errors.push(req.url()) })
  await page.goto(url)
  const status = page.locator('#progress')
  assert.match(await status.innerText(), /0\/5 recorded/)
  for (const width of [320, 390, 768, 1100]) {
    await page.setViewportSize({ width, height: 850 })
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), width + 'px')
    if (process.env.CAMPUS_CAPTURE_DIR && (width === 320 || width === 1100)) {
      await page.screenshot({ path: process.env.CAMPUS_CAPTURE_DIR + '/sheet-' + width + '.png' })
    }
  }
  for (let i = 1; i <= 5; i++) {
    await page.selectOption('[name=result' + i + ']', i === 5 ? 'Assisted' : 'Unaided')
    await page.selectOption('[name=stop' + i + ']', 'No')
  }
  assert.match(await status.innerText(), /Target met/)
  await page.selectOption('[name=stop3]', 'Yes')
  assert.match(await status.innerText(), /Needs review/)
  await page.fill('[name=note3]', 'Test only')
  // A generated fixture covers the full duration. The optional argument
  // exercises the same file picker with the browser's downloaded short run.
  const timing = createWalkTiming()
  timing.start()
  for (let i = 0; i < 46_000; i++) timing.frame(i * 20, 'standard', 'standard', 1)
  const data = timing.report('abcd123')
  const select = (id, report) => page.setInputFiles(id, {
    name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(report)),
  })
  await select('#import0', data)
  await page.getByText(/Full duration/).waitFor()
  assert.match(await page.innerText('#reading0'), /After 10 min · 300 s · 50 fps/)
  await select('#import0', { ...data, periods: data.periods.slice(1) })
  await page.getByText(/Could not read/).waitFor()
  // Retain compatibility with exports written before the five-minute breakdown.
  const { periods, ...olderReport } = data
  await select('#import1', olderReport)
  assert.match(await page.innerText('#reading1'), /Full duration/)
  assert.doesNotMatch(await page.innerText('#reading1'), /After 10 min/)
  if (process.argv[2]) {
    await page.setInputFiles('#import1', process.argv[2])
    await page.getByText(/Short run/).waitFor()
  }
  await select('#import0', { ...data, p95: 'invalid' })
  await page.getByText(/Could not read/).waitFor()
  assert.match(await page.innerText('#reading0'), /900 s/)
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('#save')])
  const saved = JSON.parse(await readFile(await file.path(), 'utf8'))
  assert.deepEqual(saved.results[0], data)
  await page.reload()
  assert.match(await status.innerText(), /0\/5 recorded/)
  await select('#open', saved)
  await page.getByText(/Saved notes loaded/).waitFor()
  assert.match(await status.innerText(), /Needs review/)
  assert.equal(await page.inputValue('[name=note3]'), 'Test only')
  assert.match(await page.innerText('#reading0'), /JS heap unavailable/)
  assert.deepEqual(errors, [])
  console.log('Offline field sheet passed layout, scoring, report validation, save and reopen checks.')
} finally {
  await browser.close()
}
