import { chromium } from 'playwright-core'

export async function launchBrowser() {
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
