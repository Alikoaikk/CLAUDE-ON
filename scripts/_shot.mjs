// Screenshot helper. Env: OUT dir, SCHEME light|dark, PATHS comma list, FULL=1 for
// full page (scrolls through first so scroll-triggered reveals have fired),
// WIDTH (default 1440), WAIT ms, CLICK regex for a button to press before shooting.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
const outDir = process.env.OUT || '/tmp/shots/'
fs.mkdirSync(outDir, { recursive: true })
const base = process.env.BASE || 'http://localhost:5180'
const scheme = process.env.SCHEME || 'light'
const width = Number(process.env.WIDTH || 1440)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme })
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)))
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
if (process.env.ADMIN !== '0') {
  await page.goto(`${base}/admin`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)
  if (await page.locator('input[type=password]').count()) {
    await page.locator('input[autocomplete=username]').fill('owner')
    await page.locator('input[type=password]').fill(process.env.ADMIN_PASSWORD || 'letmein')
    await page.getByRole('button', { name: /Sign in/ }).click()
    await page.waitForTimeout(1500)
  }
}
for (const t of (process.env.PATHS || '/').split(',')) {
  await page.goto(base + t, { waitUntil: 'networkidle' })
  await page.waitForTimeout(Number(process.env.WAIT || 2200))
  if (process.env.CLICK) {
    await page.getByRole('button', { name: new RegExp(process.env.CLICK) }).click()
    await page.waitForTimeout(2500)
  }
  if (process.env.FULL === '1') {
    // walk down the page so every whileInView entrance has fired, then back up
    const h = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < h; y += 600) {
      await page.mouse.wheel(0, 600)
      await page.waitForTimeout(120)
    }
    await page.waitForTimeout(800)
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(600)
  }
  const name = `${scheme}-${width}${t.replace(/[/?=#]/g, '_') || '_home'}.png`
  await page.screenshot({ path: `${outDir}${name}`, fullPage: process.env.FULL === '1' })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  console.log('shot', t, 'height', await page.evaluate(() => document.documentElement.scrollHeight), overflow ? 'HORIZONTAL OVERFLOW' : '')
}
console.log('errors:', errors.length ? errors.slice(0, 8) : 'none')
await browser.close()
