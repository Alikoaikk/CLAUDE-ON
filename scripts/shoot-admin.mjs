// Screenshots the redesigned CMS (Studio) shell — signs in, then captures the
// dashboard and the block library in both dark and light.
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const outDir = new URL('../shots/', import.meta.url).pathname
fs.mkdirSync(outDir, { recursive: true })
const base = 'http://localhost:5180'

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  colorScheme: 'dark',
})
const page = await ctx.newPage()

const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))

const shot = async (name) => {
  await page.waitForTimeout(1600)
  await page.screenshot({ path: `${outDir}admin-${name}.png` })
  console.log('shot', name)
}

// Sign in. BOTH fields: accounts are per-user now, so a password alone leaves
// the form on the sign-in screen and every shot below is a picture of it.
await page.goto(`${base}/admin`, { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
const pw = page.locator('input[type=password]')
if (await pw.count()) {
  await page.locator('input[autocomplete=username]').fill(process.env.ADMIN_USER ?? 'owner')
  await pw.fill(process.env.ADMIN_PASSWORD ?? 'letmein')
  await page.getByRole('button', { name: /Sign in/ }).click()
  await page.waitForTimeout(1500)
}

await page.goto(`${base}/admin`, { waitUntil: 'networkidle' })
await shot('dashboard-dark')

await page.goto(`${base}/admin/blocks`, { waitUntil: 'networkidle' })
await page.waitForTimeout(3500) // let live previews load
await shot('blocks-dark')

// flip theme: pref auto→light via the toggle in the top bar
const toggle = page.locator('header button[aria-label^="Theme"]')
await toggle.click()
await page.waitForTimeout(600)
await shot('blocks-light')

await page.goto(`${base}/admin`, { waitUntil: 'networkidle' })
await shot('dashboard-light')

// a page editor
await page.goto(`${base}/admin/home`, { waitUntil: 'networkidle' })
await shot('page-editor-light')

// the screen a block is actually added from, carrying the page it came from
await page.goto(`${base}/admin/blocks?to=home`, { waitUntil: 'networkidle' })
await page.waitForTimeout(3000)
await shot('add-a-block-light')

console.log('\nconsole errors:', errors.length ? errors : 'none')
await browser.close()
