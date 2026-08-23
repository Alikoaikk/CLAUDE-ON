/**
 * Capture any route in BOTH themes, at desktop and phone widths.
 *
 * The other shoot scripts never set a theme, so they only ever photographed
 * whatever headless Chrome defaulted to — which is how a light-only check can
 * pass while the dark palette is broken. This one sets the theme the way the
 * app really reads it (`claude-on-theme` in localStorage, plus a matching
 * `colorScheme` so `prefers-color-scheme` agrees) and fails loudly on any
 * console error.
 *
 *   node scripts/shoot-themes.mjs [path ...]      # default: /
 *   PORT=5180 node scripts/shoot-themes.mjs /claude-code
 */
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const PORT = process.env.PORT ?? '5180'
const BASE = `http://localhost:${PORT}`
const routes = process.argv.slice(2).length ? process.argv.slice(2) : ['/']
const outDir = new URL('../shots/themes/', import.meta.url).pathname
fs.mkdirSync(outDir, { recursive: true })

const VIEWS = [
  { tag: 'desktop', width: 1440, height: 900 },
  { tag: 'phone', width: 375, height: 720 },
]

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const errors = []

for (const route of routes) {
  const slug = route.replace(/^\/|\/$/g, '').replace(/\//g, '-') || 'home'
  for (const theme of ['dark', 'light']) {
    for (const view of VIEWS) {
      const label = `${slug}-${theme}-${view.tag}`
      const ctx = await browser.newContext({
        viewport: { width: view.width, height: view.height },
        colorScheme: theme,
      })
      const page = await ctx.newPage()
      page.on('console', (m) => m.type() === 'error' && errors.push(`[${label}] ${m.text()}`))
      page.on('pageerror', (e) => errors.push(`[${label}] ${e}`))

      // the theme must be in place BEFORE the app boots, or the first paint is
      // the wrong palette and the screenshot catches it mid-swap
      await page.goto(BASE + route, { waitUntil: 'domcontentloaded' })
      await page.evaluate((t) => localStorage.setItem('claude-on-theme', t), theme)
      await page.reload({ waitUntil: 'networkidle' })
      await page.waitForTimeout(2500)

      await page.screenshot({ path: `${outDir}${label}.png`, fullPage: true })
      await ctx.close()
    }
  }
}

await browser.close()
if (errors.length) {
  console.error('CONSOLE ERRORS:\n' + errors.join('\n'))
  process.exitCode = 1
} else {
  console.log(`no console errors across ${routes.length * 4} captures`)
}
console.log('shots ->', outDir)
