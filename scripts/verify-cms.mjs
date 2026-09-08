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
const OWNER_PASSWORD = process.env.ADMIN_PASSWORD ?? 'letmein'
const EDITOR_PASSWORD = 'an-editor-password'

async function signInAs(username, password) {
  await goto('/admin')
  await page.waitForTimeout(700)
  if ((await page.locator('input[type=password]').count()) === 0) {
    await page.getByRole('button', { name: /Sign out/ }).click()
    await page.waitForTimeout(900)
  }
  await page.locator('input[autocomplete=username]').fill(username)
  await page.locator('input[type=password]').fill(password)
  await page.getByRole('button', { name: /Sign in/ }).click()
  await page.waitForTimeout(1500)
}

await signInAs('owner', OWNER_PASSWORD)
await shot('dashboard', 1200)
ok('personalised dashboard', (await page.getByText(/Hello,/).count()) > 0)
// the dashboard tells this ACCOUNT what its own save will do — and the owner is
// a Super User, whose saves go straight on the site
ok(
  'save-outcome sentence, in the owner’s terms',
  (await page.getByText(/goes on the site immediately/i).count()) > 0,
)
ok('site-wide cards', (await page.getByText('Site footer').count()) > 0)

// ---- 3. people: add an account ----
// Accounts live outside git, so this run may be the second one against the
// same machine. Adding a name that is already there fails on the duplicate and
// takes the rest of the pass down with it — so the account is made only when
// it is missing, and the check is "it is there", not "it was made just now".
await goto('/admin/people')
await page.waitForTimeout(800)
ok('owner shown as built in', (await page.getByText('Built in').count()) > 0)
async function ensurePerson(name, username, password, role) {
  if ((await page.getByText(name).count()) > 0) return
  await page.getByRole('button', { name: /Add a person/ }).click()
  await page.getByLabel(/Display name/).fill(name)
  await page.getByLabel(/Username/).fill(username)
  await page.getByLabel(/Password/).fill(password)
  // the same role words label a chip on every existing row too; the new-account
  // panel is drawn above the list, so the first one is the one being filled in
  await page.getByRole('button', { name: role }).first().click()
  await page.getByRole('button', { name: /Add the account/ }).click()
  await page.waitForTimeout(1000)
}

await ensurePerson('Ray Reviewer', 'ray', 'a-review-password', 'Authorizer')
await ensurePerson('Edie Editor', 'edie', EDITOR_PASSWORD, 'Editor')
ok('reviewer account exists', (await page.getByText('Ray Reviewer').count()) > 0)
ok('editor account exists', (await page.getByText('Edie Editor').count()) > 0)
await shot('people', 800)

// ---- 4. the queue: edit a live block → draft → review → approve → live ----
// Signed in as the EDITOR. A Super User edits and approves at once, so their own
// save goes straight on the site and there is no draft to follow — running this
// path as the owner tests a queue that, for them, correctly does not exist.
await signInAs('edie', EDITOR_PASSWORD)
await goto('/admin/home')
await page.waitForTimeout(1200)
ok('position numbers', (await page.getByText('01', { exact: true }).count()) > 0)
await page.getByRole('link', { name: 'Edit', exact: true }).first().click()
await page.waitForTimeout(2000)

// scoped to <main>: the rail has its own inputs (the page filter), and "the
// first input on the screen" stopped meaning "the first field of the form"
const nameInput = page
  .locator('main input:not([type=password]):not([type=hidden]):not([type=file])')
  .first()
const oldName = await nameInput.inputValue()
await nameInput.fill('Claude QUEUED')
await page.waitForTimeout(400)
await page.getByRole('button', { name: /Save changes/ }).click()
await page.waitForTimeout(1500)
ok('an editor’s save stages a draft', (await page.getByText(/Saved to your draft/).count()) > 0)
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

// approve as the owner: an editor may not decide their own work
await signInAs('owner', OWNER_PASSWORD)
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

// ---- 4b. put the words back ----
// This script edits the live site, so it restores what it borrowed. Signed in as
// the owner the save goes straight on, which is what makes the run repeatable:
// a second pass starts from the same words the first one did.
await goto('/admin/home')
await page.waitForTimeout(1000)
await page.getByRole('link', { name: 'Edit', exact: true }).first().click()
await page.waitForTimeout(1500)
await nameInput.fill(oldName)
await page.waitForTimeout(400)
await page.getByRole('button', { name: /Save changes/ }).click()
await page.waitForTimeout(1500)
await goto('/')
await page.waitForTimeout(2000)
ok(
  'the borrowed words are given back',
  !((await page.locator('h1').first().textContent()) ?? '').includes('QUEUED'),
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

// and back to the surface it had
await goto('/admin/home')
await page.waitForTimeout(1000)
await page.getByRole('link', { name: 'Edit', exact: true }).nth(1).click()
await page.waitForTimeout(1500)
await page.getByRole('button', { name: 'Default' }).click()
await page.waitForTimeout(300)
await page.getByRole('button', { name: /Save changes/ }).click()
await page.waitForTimeout(1200)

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
