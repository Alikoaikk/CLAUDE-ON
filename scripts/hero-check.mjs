import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()
await page.goto('http://localhost:5180/', { waitUntil: 'networkidle' })
await page.waitForTimeout(2600)
await page.screenshot({ path: 'shots/1-hero-fixed.png' })
await browser.close()
