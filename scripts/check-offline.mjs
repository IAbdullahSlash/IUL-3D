// Smoke-test the shipped single-file app using public UI only, with HTTP
// disabled and without any of the development build's debugging hooks.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { launchBrowser } from './browser.mjs'

const preview = resolve(process.argv[2] ?? 'dist/campus-atlas-preview.html')
const browser = await launchBrowser()
try {
  const page = await browser.newPage({
    viewport: { width: 1024, height: 700 }, deviceScaleFactor: .5, reducedMotion: 'reduce',
    hasTouch: true, offline: true, acceptDownloads: true,
  })
  const errors = []
  page.setDefaultTimeout(150_000)
  page.on('pageerror', error => { errors.push(error.message); console.error(error.message) })
  // Supply just the entry document from memory. No server, browser file
  // permissions, service worker or previously cached assets are needed.
  const url = 'https://atlas.test/'
  await page.route(url, route => route.fulfill({ path: preview, contentType: 'text/html' }), { times: 1 })
  page.on('request', request => {
    if (/^https?:/.test(request.url()) && request.url() !== url) errors.push('External dependency ' + request.url())
  })
  const tap = action => page.locator('[data-action="' + action + '"]').first().tap()
  await page.goto(url)
  await page.locator('.map-loading').waitFor({ state: 'hidden' })
  await tap('walk')
  // The normal start is outside the gate. The route starts by the guide.
  await tap('choose-walk-route')
  await page.selectOption('#walk-from', 'gate')
  await page.selectOption('#walk-to', 'block-d')
  await tap('start-walk-route')
  await page.waitForFunction(() => document.querySelector('#walk-talk-prompt')?.textContent.includes('Aisha'))
  await tap('walk-interact')
  await page.locator('#walk-talk-portrait').evaluate(img => img.decode())
  assert.match(await page.locator('#walk-talk-name').textContent(), /Aisha/)
  await tap('close-walk-talk')
  console.log('Offline walk and conversation portrait loaded.')
  await tap('walk-pause')
  await tap('walk-spots')
  await tap('record-walk')
  await page.locator('#walk-recording-badge').waitFor()
  await page.locator('#viewport').focus()
  await page.keyboard.down('w')
  try {
    // Walk for at least two seconds and enough frames even on software WebGL.
    await page.evaluate(() => new Promise(resolve => {
      const start = performance.now()
      let frames = 0
      function tick(time) {
        if (++frames >= 30 && time - start >= 2000) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    }))
  } finally { await page.keyboard.up('w') }
  await tap('walk-pause')
  await tap('walk-spots')
  await tap('record-walk')
  assert.match(await page.locator('#walk-spots-status').textContent(), /ready to replay/)
  await tap('replay-walk')
  await page.locator('#walk-replay-bar').waitFor()
  await page.locator('#walk-replay-bar').waitFor({ state: 'hidden' })
  console.log('A recorded walk replayed and returned to the player.')
  await tap('walk-pause')
  await tap('walk-exit')
  await tap('about')
  const [download] = await Promise.all([page.waitForEvent('download'), tap('export')])
  const bytes = await readFile(await download.path())
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF')
  assert.equal(bytes.readUInt32LE(8), bytes.length)
  const model = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString())
  assert.ok(model.meshes.length > 10)
  assert.ok(!model.nodes.some(n => n.name === 'Walk character'))
  assert.deepEqual(errors, [])
  console.log('Post-replay download verified offline, ' + bytes.length + ' bytes.')
} finally {
  await browser.close()
}
