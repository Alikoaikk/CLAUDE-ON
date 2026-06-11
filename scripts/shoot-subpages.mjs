// Screenshot every route to verify the sub-pages render.
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const outDir = new URL('../shots/', import.meta.url).pathname
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()

const errors = []
page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))
page.on('pageerror', (err) => errors.push(String(err)))

// gallery card click navigates internally (scope to the knowledge section link)
await page.goto('http://localhost:5180/', { waitUntil: 'networkidle' })
await page.evaluate(() => document.getElementById('knowledge')?.scrollIntoView())
await page.waitForTimeout(1800)
await page.click('#knowledge a[href="/claude-code"]')
await page.waitForTimeout(2200)
await page.screenshot({ path: outDir + 'sub-1-claude-code-top.png' })
await page.evaluate(() => window.scrollBy(0, 1100))
await page.waitForTimeout(1500)
await page.screenshot({ path: outDir + 'sub-2-claude-code-grid.png' })

// installation page via card click
await page.click('a[href="/claude-code/installation-init"]')
await page.waitForTimeout(2200)
await page.screenshot({ path: outDir + 'sub-3-install-top.png' })
await page.evaluate(() => window.scrollBy(0, 900))
await page.waitForTimeout(1200)
await page.screenshot({ path: outDir + 'sub-4-install-steps.png' })

// blank page
await page.goto('http://localhost:5180/claude-code/models', { waitUntil: 'networkidle' })
await page.waitForTimeout(1800)
await page.screenshot({ path: outDir + 'sub-5-blank-models.png' })

// claude design
await page.goto('http://localhost:5180/claude-design', { waitUntil: 'networkidle' })
await page.waitForTimeout(2000)
await page.screenshot({ path: outDir + 'sub-6-design-top.png' })
await page.evaluate(() => window.scrollBy(0, 1400))
await page.waitForTimeout(1400)
await page.screenshot({ path: outDir + 'sub-7-design-mid.png' })
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
await page.waitForTimeout(1400)
await page.screenshot({ path: outDir + 'sub-8-design-end.png' })

// claude.ai blank page from home gallery
await page.goto('http://localhost:5180/claude-ai', { waitUntil: 'networkidle' })
await page.waitForTimeout(1600)
await page.screenshot({ path: outDir + 'sub-9-blank-claude-ai.png' })

console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
