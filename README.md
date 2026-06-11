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
npm install
npm run dev       # local dev server
```

```bash
npm run build     # production build → dist/
npm run preview   # serve the production build locally
```

> The app uses client-side routing — when deploying, rewrite all paths to `index.html`.

## Credits

Built by [Ali Koaik](https://github.com/Alikoaikk) together with **Claude Fable 5** (Anthropic) via Claude Code — design, animation system, and Notion mirroring co-developed in pair.

## Structure

- `src/data/` — all page content as typed data, mirrored 1:1 from Notion
- `src/pages/` — Home + sub-pages (Claude Code hub, Installation & init, Claude Design, blank-page placeholders)
- `src/components/` — sections and `ui/` primitives (TiltCard, Collapse, StatusPill, CodeBlock, …)
- `scripts/` — headless-Chrome screenshot scripts used for visual verification
