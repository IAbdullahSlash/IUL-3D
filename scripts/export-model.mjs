// Rebuilds public/models/integral-university-phase-1.glb from the current sources.
// It opens the atlas in a locally installed Edge or Chrome without a window and runs
// the same exporter as the app's download button. Pass a browser path in
// CAMPUS_EXPORT_BROWSER to use another Chromium build.
import { writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { modelSourceHash } from './model-source-hash.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const outputPath = resolve(root, process.argv[2] || 'public/models/integral-university-phase-1.glb')
const sourceHash = modelSourceHash()

async function launchBrowser() {
  const options = { headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }
  if (process.env.CAMPUS_EXPORT_BROWSER)
    return chromium.launch({ ...options, executablePath: process.env.CAMPUS_EXPORT_BROWSER })
  const failures = []
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ ...options, channel })
    } catch (error) {
      failures.push(`${channel}: ${error.message.split('\n')[0]}`)
    }
  }
  throw new Error(`No Edge or Chrome installation was found. Set CAMPUS_EXPORT_BROWSER to a Chromium executable.\n${failures.join('\n')}`)
}

const server = await createServer({ root, logLevel: 'warn', server: { port: 0, strictPort: false } })
let browser
try {
  await server.listen()
  const url = server.resolvedUrls.local[0]
  browser = await launchBrowser()
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  console.log('Building the campus model…')
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__atlasDebug?.complete, null, { timeout: 180_000 })
    .catch((error) => { throw new Error(`The atlas did not finish loading.${errors.length ? `\n${errors.join('\n')}` : ''}\n${error.message}`) })
  // Both textures load asynchronously. The exporter embeds them.
  await page.waitForLoadState('networkidle')
  const encoded = await page.evaluate(async (hash) => {
    const { exportCampusModel } = await import('/src/export-model.js')
    const blob = await exportCampusModel(window.__atlasDebug.world, { sourceHash: hash })
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let text = ''
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    return btoa(text)
  }, sourceHash)
  const bytes = Buffer.from(encoded, 'base64')
  await writeFile(outputPath, bytes)
  console.log(`Saved ${(bytes.length / 1e6).toFixed(2)} MB to ${outputPath} (sources ${sourceHash})`)
} finally {
  await browser?.close()
  await server.close()
}
