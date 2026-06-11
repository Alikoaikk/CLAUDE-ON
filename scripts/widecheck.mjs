import { chromium } from 'playwright-core'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await (await browser.newContext({ viewport: { width: 1512, height: 950 } })).newPage()
await page.goto('http://localhost:5180/claude-code/installation-init', { waitUntil: 'networkidle' })
await page.evaluate(() => window.scrollBy(0, 850))
await page.waitForTimeout(1800)
await page.screenshot({ path: 'shots/wide-steps.png' })
await browser.close()
