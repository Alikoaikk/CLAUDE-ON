# Claude-ON

A field guide to Anthropic's Claude family — products, use-cases, ecosystem map and learning notes. Mirrored from the [Claude-ON Notion page](https://app.notion.com/p/377b506b03938040b54fe3e903799d0b) and rebuilt as an animated website.

## Stack

- **Vite + React 19 + TypeScript**
- **Tailwind CSS v4** — design tokens via `@theme`
- **Lenis** — smooth scrolling
- **GSAP + ScrollTrigger** — scroll-driven animation (ecosystem map, hero)
- **Motion (Framer Motion)** — entrances, layout animation, collapsibles
- **three.js** — the WebGL shader orb behind the hero
- **react-router** — sub-pages (Claude Code, Installation, Claude Design, …)

## Run it

```bash
make setup        # install project dependencies
npm run dev       # local dev server
```

```bash
npm run build     # production build → dist/
npm run preview   # serve the production build locally
```

> The app uses client-side routing — when deploying, rewrite all paths to `index.html` (already configured for Vercel in `vercel.json`).

## Notion auto-sync

The editable words live in `src/data/generated.json`. `npm run sync` regenerates that file from the live Notion page, and `.github/workflows/sync-notion.yml` runs it every 30 minutes, committing only when content changed — a connected host (Vercel/Netlify) then redeploys automatically.

One-time setup:

1. Create an internal integration at [notion.so/my-integrations](https://www.notion.so/my-integrations) and copy its secret.
2. On the Claude-ON Notion page: **••• → Connections → add your integration** (gives it read access to the page and sub-pages).
3. In the GitHub repo: **Settings → Secrets and variables → Actions → New repository secret**, name `NOTION_TOKEN`, paste the secret.
4. (Optional) run it immediately from the **Actions** tab → *Sync content from Notion* → *Run workflow*.

What syncs: hero text, both product tables, the ASCII map, gallery cards + statuses and their full page content (new database pages become real pages automatically), references (real bookmark URLs), the Ideas lists/callout, the Claude Code intro/capabilities, and every curriculum section — name, status, and full page content, including Installation & init. Only the art-directed Claude Design page and uploaded images stay code-managed (Notion file URLs expire hourly). Every parser falls back to the previous value on failure, so a surprising Notion edit can never break the build.

## Credits

Built by [Ali Koaik](https://github.com/Alikoaikk) together with **Claude Fable 5** (Anthropic) via Claude Code — design, animation system, and Notion mirroring co-developed in pair.

## Structure

- `src/data/` — all page content as typed data, mirrored 1:1 from Notion
- `src/pages/` — Home + sub-pages (Claude Code hub, synced section/database pages, Claude Design, blank-page placeholders)
- `src/components/` — sections and `ui/` primitives (TiltCard, Collapse, StatusPill, CodeBlock, …)
- `scripts/` — headless-Chrome screenshot scripts used for visual verification
