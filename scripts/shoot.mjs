// Drives headless Chrome over the dev server and captures section screenshots.
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const outDir = new URL('../shots/', import.meta.url).pathname
fs.mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage()

const errors = []
page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()))
page.on('pageerror', (err) => errors.push(String(err)))

await page.goto('http://localhost:5180/', { waitUntil: 'networkidle' })
await page.waitForTimeout(2500)
await page.screenshot({ path: outDir + '1-hero.png' })

for (const [i, id] of ['products', 'ecosystem', 'knowledge', 'notes'].entries()) {
  await page.evaluate((sel) => document.getElementById(sel)?.scrollIntoView(), id)
  await page.waitForTimeout(2200)
  await page.screenshot({ path: `${outDir}${i + 2}-${id}.png` })
}

// open the collapsibles in the notes section
await page.getByRole('button', { name: /References/ }).click()
await page.waitForTimeout(900)
await page.getByRole('button', { name: /Ideas to do/ }).click()
await page.waitForTimeout(1200)
await page.screenshot({ path: outDir + '6-notes-open.png', fullPage: false })
await page.evaluate(() => window.scrollBy(0, 700))
await page.waitForTimeout(900)
await page.screenshot({ path: outDir + '7-ideas.png' })

// images collapse + footer
await page.getByRole('button', { name: /Images/ }).click()
await page.waitForTimeout(1000)
await page.evaluate(() => window.scrollBy(0, 900))
await page.waitForTimeout(900)
await page.screenshot({ path: outDir + '8-images.png' })
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
await page.waitForTimeout(1200)
await page.screenshot({ path: outDir + '9-footer.png' })

// ascii toggle
await page.evaluate(() => document.getElementById('ecosystem')?.scrollIntoView())
await page.waitForTimeout(800)
await page.getByRole('button', { name: 'ascii' }).click()
await page.waitForTimeout(800)
await page.screenshot({ path: outDir + '10-ascii.png' })

// mobile viewport
const mob = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage()
await mob.goto('http://localhost:5180/', { waitUntil: 'networkidle' })
await mob.waitForTimeout(2000)
await mob.screenshot({ path: outDir + '11-mobile-hero.png' })
await mob.evaluate((sel) => document.getElementById(sel)?.scrollIntoView(), 'products')
await mob.waitForTimeout(1500)
await mob.screenshot({ path: outDir + '12-mobile-products.png' })

console.log('console errors:', errors.length ? errors : 'none')
await browser.close()
