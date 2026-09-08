import { chromium } from 'playwright-core'
import fs from 'node:fs'
const outDir = process.env.OUT || '/tmp/shots/'
fs.mkdirSync(outDir, { recursive: true })
const base = 'http://localhost:5180'
const scheme = process.env.SCHEME || 'light'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme })
const page = await ctx.newPage()
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0,200)))
page.on('pageerror', (e) => errors.push(String(e).slice(0,200)))
await page.goto(`${base}/admin`, { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
if (await page.locator('input[type=password]').count()) {
  await page.locator('input[autocomplete=username]').fill('owner')
  await page.locator('input[type=password]').fill('letmein')
  await page.getByRole('button', { name: /Sign in/ }).click()
  await page.waitForTimeout(1500)
}
for (const t of (process.env.PATHS || '/admin').split(',')) {
  await page.goto(base + t, { waitUntil: 'networkidle' })
  await page.waitForTimeout(Number(process.env.WAIT || 2200))
  if (process.env.CLICK) { await page.getByRole('button', { name: new RegExp(process.env.CLICK) }).click(); await page.waitForTimeout(2500) }
  await page.screenshot({ path: `${outDir}${scheme}${t.replace(/[/?=]/g,'_')}.png`, fullPage: process.env.FULL === '1' })
  console.log('shot', t, await page.evaluate(() => document.documentElement.scrollHeight))
}
console.log('errors:', errors.length ? errors.slice(0,6) : 'none')
await browser.close()
