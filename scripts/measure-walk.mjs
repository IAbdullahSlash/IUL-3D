// Measures Walk mode at fixed stations around the campus, at each graphics tier,
// in a headless Edge or Chrome (as export-model.mjs). At every station it waits
// for frames rendered there, then reports what the renderer submitted (draw
// calls, triangles), drawn figures and CPU time in the walk update. Software
// rendering is slow and unlike a real GPU, so frame rates are left out; the
// submitted work is what this compares.
//   npm run measure:walk            all tiers
//   npm run measure:walk -- high    one tier
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { launchBrowser } from './browser.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const named = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const tiers = named.length ? named : ['low', 'standard', 'high']
const stations = ['gate', 'garden', 'library', 'cafeteria', 'hospital', 'boys-hostel-south']

const server = await createServer({ root, logLevel: 'warn', server: { host: '127.0.0.1', port: 0, strictPort: false, hmr: false, watch: null } })
let browser
try {
  await server.listen()
  browser = await launchBrowser()
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  // Initial shader compilation on software WebGL can exceed the default
  // action timeout even after the campus data finishes loading.
  page.setDefaultTimeout(180_000)
  page.on('pageerror', (error) => console.error('Page error:', error.message))
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__atlasDebug?.complete, null, { timeout: 180_000 })
  await page.click('[data-action="walk"]')
  await page.waitForTimeout(1500)
  // Midday, so lamps and lit windows do not vary between runs.
  await page.evaluate(() => {
    const slider = document.querySelector('#walk-hour')
    slider.value = '12'
    slider.dispatchEvent(new Event('input', { bubbles: true }))
  })
  const rows = []
  for (const tier of tiers) {
    await page.evaluate((tier) => {
      const select = document.querySelector('#walk-quality')
      select.value = tier
      select.dispatchEvent(new Event('input', { bubbles: true }))
    }, tier)
    for (const station of stations) {
      await page.evaluate(async (station) => {
        const { placeById } = await import('/src/places.js')
        const { walking } = window.__atlasDebug
        walking.placeWalker(walking.findSpawn(placeById.get(station).entrance, 12), 0)
        window.__atlasDebug.metricsReset()
      }, station)
      // Let the view settle there, then measure two fresh frames.
      await page.waitForFunction(() => window.__atlasDebug.metrics().frames >= 3, null, { timeout: 240_000, polling: 500 })
      await page.evaluate(() => window.__atlasDebug.metricsReset())
      await page.waitForFunction(() => window.__atlasDebug.metrics().frames >= 2, null, { timeout: 240_000, polling: 500 })
      const m = await page.evaluate(() => window.__atlasDebug.metrics())
      console.log(tier, station, 'sampled')
      rows.push({ tier, station, drawCalls: m.drawCalls, triangles: m.triangles, actors: m.actors, updateMs: m.updateMs })
    }
  }
  console.table(rows)
} finally {
  await browser?.close()
  await server.close()
}
