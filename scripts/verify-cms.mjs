// Drives the rebuilt CMS end to end against a running dev server (port 5180):
// the public site, owner sign-in, the approval queue (draft → review →
// approve → live), row properties reaching the site, people and activity.
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const outDir = new URL('../shots/', import.meta.url).pathname
fs.mkdirSync(outDir, { recursive: true })
const base = 'http://localhost:5180'
const results = []
const ok = (name, pass, extra = '') =>
  results.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`)

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 950 }, colorScheme: 'dark' })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))

const shot = async (name, ms = 1500) => {
  await page.waitForTimeout(ms)
  await page.screenshot({ path: `${outDir}v2-${name}.png` })
}
const goto = (path) => page.goto(`${base}${path}`, { waitUntil: 'networkidle' }).catch(() => {})

// ---- 1. the public site renders from the CMS ----
await goto('/')
await shot('home', 2500)
ok('home hero renders', /Claude/.test((await page.locator('h1').first().textContent()) ?? ''))
ok('nav shared block', (await page.getByRole('button', { name: 'Overview' }).count()) > 0)
ok('footer shared block', (await page.locator('footer .animate-marquee').count()) > 0)

// ---- 2. owner sign-in (username + password) ----
await goto('/admin')
await page.waitForTimeout(1000)
await page.locator('input[autocomplete=username]').fill('owner')
await page.locator('input[type=password]').fill(process.env.ADMIN_PASSWORD ?? 'letmein')
await page.getByRole('button', { name: /Sign in/ }).click()
await page.waitForTimeout(1500)
await shot('dashboard', 1200)
ok('personalised dashboard', (await page.getByText(/Hello,/).count()) > 0)
ok('save-outcome sentence', (await page.getByText(/go to Review first/i).count()) > 0)
ok('site-wide cards', (await page.getByText('Site footer').count()) > 0)

// ---- 3. people: add an account ----
await goto('/admin/people')
await page.waitForTimeout(800)
ok('owner shown as built in', (await page.getByText('Built in').count()) > 0)
await page.getByRole('button', { name: /Add a person/ }).click()
await page.getByLabel(/Display name/).fill('Ray Reviewer')
await page.getByLabel(/Username/).fill('ray')
await page.getByLabel(/Password/).fill('a-review-password')
await page.getByRole('button', { name: 'Authorizer' }).click()
await page.getByRole('button', { name: /Add the account/ }).click()
await page.waitForTimeout(1000)
ok('account added', (await page.getByText('Ray Reviewer').count()) > 0)
await shot('people', 800)

// ---- 4. the queue: edit a live block → draft → review → approve → live ----
await goto('/admin/home')
await page.waitForTimeout(1200)
ok('position numbers', (await page.getByText('01', { exact: true }).count()) > 0)
await page.getByRole('link', { name: 'Edit', exact: true }).first().click()
await page.waitForTimeout(2000)

const nameInput = page.locator('.cms input:not([type=password]):not([type=hidden]):not([type=file])').first()
const oldName = await nameInput.inputValue()
await nameInput.fill('Claude QUEUED')
await page.waitForTimeout(400)
await page.getByRole('button', { name: /Save changes/ }).click()
await page.waitForTimeout(1500)
ok('save staged to a draft', (await page.getByText(/Saved to your draft/).count()) > 0)
await shot('section-draft', 800)

// live site still shows the old words
await goto('/')
await page.waitForTimeout(2000)
ok(
  'live site unchanged while drafted',
  !((await page.locator('h1').first().textContent()) ?? '').includes('QUEUED'),
)

// submit from the section editor
await goto('/admin/home')
await page.waitForTimeout(1000)
await page.getByRole('link', { name: 'Edit', exact: true }).first().click()
await page.waitForTimeout(1500)
await page.getByRole('button', { name: /Send to Review/ }).click()
await page.waitForTimeout(1200)
ok('now in review', (await page.getByText('In review').count()) > 0)

// approve in Review (super may decide their own)
await goto('/admin/review')
await page.waitForTimeout(1200)
await shot('review', 800)
ok('diff table shows the change', (await page.getByText('Would become').count()) > 0)
await page.getByRole('button', { name: /Approve — put it live/ }).click()
await page.waitForTimeout(1500)

await goto('/')
await page.waitForTimeout(2000)
ok(
  'approved words are live',
  ((await page.locator('h1').first().textContent()) ?? '').includes('QUEUED'),
)

// ---- 5. row properties: background reaches the site ----
await goto('/admin/home')
await page.waitForTimeout(1000)
await page.getByRole('link', { name: 'Edit', exact: true }).nth(1).click()
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Tinted' }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /Save changes/ }).click()
await page.waitForTimeout(1200)
const staged = (await page.getByText(/Saved to your draft/).count()) > 0
if (staged) {
  await page.getByRole('button', { name: /Send to Review/ }).click()
  await page.waitForTimeout(1000)
  await goto('/admin/review')
  await page.waitForTimeout(1000)
  await page.getByRole('button', { name: /Approve — put it live/ }).click()
  await page.waitForTimeout(1200)
}
await goto('/')
await page.waitForTimeout(2000)
ok('surface class on the public band', (await page.locator('.surface-tint').count()) > 0)

// ---- 6. activity remembers all of it ----
await goto('/admin/activity')
await page.waitForTimeout(1200)
await shot('activity', 800)
ok('activity records the approval', (await page.getByText(/approved a change/).count()) > 0)
ok('activity records the queueing', (await page.getByText(/saved a change to their draft/).count()) > 0)
const workHasSignIn = (await page.getByText(/signed in/).count()) > 0
ok('sign-ins live apart from the work', !workHasSignIn)

console.log('\n' + results.join('\n'))
console.log('\npage errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0)
