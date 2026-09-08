# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Claude-ON is a Vite + React 19 + TypeScript single-page app: an animated, guided learning site about Anthropic's Claude family. It layers a Supabase-backed login + per-module progress tracker, and ships **its own CMS** — a thin editing layer at `/admin` that changes the site's copy, images and page structure without touching code. Content used to be mirrored from Notion; the CMS is now the source of truth for **every page with words on it** — `/`, the Claude Code hub and its whole curriculum, Claude Design, and anything an editor makes next (see `design.md`; the architecture spec it follows is `CMS-SPEC-PORTABLE.md`). What stays code-owned is the app, not the content: `/login`, `/profile`, and the three model profiles at `/claude-code/models/:model`, which no block covers. Reserved slugs live in `src/cms/slug.ts` and now list only addresses a real route already answers at.

**CMS data flow:** `content/pages/*.json` + `content/shared/{nav,footer}.json` are the database; `content/pending/` is the approval queue; `content/users.json` (accounts, scrypt hashes) and `content/activity/` (append-only audit log) are **gitignored**. `scripts/cms-api.mjs` provides (a) `virtual:claude-on-content` — the public read path, bundling **published pages / visible sections only** so drafts never ship in client JS — and (b) the dev-only `/api/cms/*` write middleware: every route re-checks the session (per-user, roles/capabilities in `src/cms/roles.ts`) and routes writes through `applyOrStage` — public-facing edits become pending changes that go live only when approved in `/admin/review` (see `src/cms/pending.ts`: baselines, locks, stale-refusal). `src/data/cms.ts` validates everything through the same `parseSection` the editor runs. Sections carry row properties (`background` surface, `reveal` switch — stored as absence). Adding a section type touches exactly four total `Record`s (`SectionContent`, `SECTION_REGISTRY`, `PARSERS`, `SECTION_FIELDS`) — the compiler enforces completeness; never weaken it. The full spec is `CMS-REBUILD-SPEC.md`; the as-built documentation is `design.md`.

## Commands

```bash
npm run dev       # Vite dev server (default port 5173; screenshot scripts target 5180)
npm run build     # tsc -b (type-check) then vite build → dist/
npm run lint      # ESLint across the repo
npm run test      # vitest — the content pipeline (validators, store, media, excerpts)
npm run preview   # serve the production build locally
npm run import-content  # re-import the Notion snapshot into content/ (--force to replace)
npm run sync      # retired: refresh src/data/generated.json from Notion (needs NOTION_TOKEN)

make help         # list every target
make up / down    # backgrounded dev server that waits until it really answers
make check        # typecheck + lint + test + build — everything CI would run
```

`make up` is the reliable way to start a server for scripts: it refuses a port a stranger holds, waits for a real HTTP answer, and `make down` kills the whole process group so no `vite` child is orphaned. State lives in `.run/dev-<port>.pid` (per-port, so two ports don't collide).

Tests cover the **content pipeline and nothing else** — no component snapshots, no e2e. For visual checks, the `scripts/*.mjs` files drive headless Chrome (via `playwright-core`, `channel: 'chrome'`) against a running dev server and write PNGs into `shots/` (gitignored): `shoot.mjs` (home), `shoot-subpages.mjs`, `hero-check.mjs`, `widecheck.mjs`.

## Environment

Copy `.env.example` to `.env.local`:
- `ADMIN_PASSWORD` — unlocks the CMS at `/admin`. **Server-side only** — never give it a `VITE_` prefix or it lands in the client bundle. Unset means the editor is **off, not open**.
- `NOTION_TOKEN` — for `npm run sync` (server-side only; the sync script also reads it directly from `.env.local`).
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` — for auth/progress. If unset, `supabaseReady` is `false` and the app degrades gracefully (no login, progress not persisted) rather than crashing.

## Architecture

**Two content systems, kept apart:**

1. **Notion-synced content (read-only output).** `scripts/sync-notion.mjs` pulls from the Notion page (`MAIN_PAGE_ID`) into `src/data/generated.json`. `.github/workflows/sync-notion.yml` runs it every 30 min and commits only on change, triggering a host redeploy. Each section is parsed independently and **falls back to the previous value on failure**, so a surprising Notion edit can't break the build. Treat `generated.json` as build output — never hand-edit it; change copy in Notion and run `npm run sync`.

2. **Typed adapter layer.** `src/data/content.ts` and `src/data/subpages.ts` wrap `generated.json` with types, routes, and slug normalization. Now that the curriculum is CMS-owned, only `DynamicPage` (the fallback for slugs the CMS doesn't claim) and a few types still read them — nothing on a page an editor can reach.

**Routing** (`src/App.tsx`) is client-side via `react-router-dom`. Order matters: `/claude-code/models/:model` is three segments and is registered before the CMS's `/:parent/:slug`, and `/:slug` + `/:parent/:slug` (SitePage) are the catch-alls before `*` — they serve any **published CMS page** that claims that exact address and fall back to DynamicPage (the retired Notion mirror) for slugs the CMS doesn't own. Smooth scrolling is the site's, not the editor's: `SmoothScroll` boots Lenis everywhere **except** `/admin/**` and `/preview` — Lenis drives the whole document, so inside a shell of scrolling panes a wheel over a pane moves the page behind it, and `/preview` is one document per live preview, each of which would otherwise run its own rAF loop. `/admin/**` is the editor (gated by `AdminLayout`), `/preview` is the page inside every live-preview iframe. `ScrollReset` does custom scroll restoration — top when entering a child, restore position when returning child→parent — and must route through GSAP `ScrollTrigger` (`clearScrollMemory('manual')`, `refresh()`) and Lenis (`resize()` before `scrollTo`), or ScrollTrigger re-applies its own remembered scroll and undoes a plain assignment.

**Motion stack** is already wired together: Lenis (smooth scroll, via `useLenis`), GSAP + ScrollTrigger (scroll-driven: ecosystem map, hero), Motion/Framer (entrances, layout, collapsibles), `split-type` (text splitting), three.js (`HeroOrb` shader). Extend these patterns; do not introduce a second scrolling or animation system. Respect existing reduced-motion guards and effect cleanup.

**Auth + progress** (`src/context/`). `ProgressProvider` creates the Supabase client, tracks the session via `onAuthStateChange`, and exposes `signIn/signUp/signOut`, `states`, and `setModuleState` through `ProgressContext`. Progress modules are **derived from the CMS**, not stored as a separate list: `src/data/claudeCodeProgress.ts` calls `progressModulesFrom(allPublishedPages())` (`src/shared/progress.ts`), and a page opts in by carrying a `progressId` — set in the editor under “Where it lives”. The id is deliberately not the slug: it is the key of a row in someone's `module_progress` table, so renaming or re-parenting a lesson must not erase their record of having finished it. State persists to the Supabase `module_progress` table (schema in `supabase.sql`, RLS scopes every row to `auth.uid()`). `setModuleState` updates local state optimistically then upserts.

## Conventions

- CMS section bands build from `src/web/sections/_kit.tsx` + `_tokens.ts` (`BAND` rhythm, `TYPE` scale, `Rise`, `BandHeader`, `PillLink`, the one `EASE`); sub-pages wrap in `SubpageLayout`. Use these so spacing, headings and motion stay one system — the old `ui/Section` wrapper was replaced by `BAND`.
- Render synced content with `NotionBlocks` / `InlineMd`. `InlineMd` only handles the light markdown the sync script emits: `**bold**` and `` `code` ``.
- Tailwind v4: design tokens are defined via `@theme` in `src/index.css`; style with utility classes consistent with the existing tokens.
- Client-side routing requires SPA rewrites — already set for Vercel in `vercel.json` (all paths → `index.html`).
