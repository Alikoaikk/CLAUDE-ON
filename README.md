# Claude-ON

A field guide to Anthropic's Claude family — the products, what each one is for, how they
connect, and five hands-on guides (Claude Code, Claude.ai, Claude Design, Claude in Chrome,
Claude Cowork). It is an animated single-page app with its own small CMS: the words on the
site are edited in the browser, not in the code.

## Stack

- **Vite + React 19 + TypeScript**, **Tailwind CSS v4** (design tokens via `@theme` in `src/index.css`)
- **Lenis** smooth scrolling, **GSAP + ScrollTrigger** for scroll-driven bands, **Motion** for entrances, **three.js** for the hero orb
- **react-router** for pages, **Supabase** for login and per-lesson progress

## Run it

```bash
make up            # start the dev server in the background and wait until it answers
make down          # stop it (kills the whole process group)
npm run dev        # or run it in the foreground on :5173
```

```bash
make check         # typecheck + lint + test + build — everything CI runs
npm run build      # production build → dist/
npm run preview    # serve that build locally
```

`make help` lists every target.

## Editing the content

The CMS lives at **`/admin`** on the dev server and is the source of truth for every page
with words on it — the home page, the Claude Code hub and its eleven lessons, and the four
product guides. Sign in with the account set by `ADMIN_PASSWORD`.

- Pages are files: `content/pages/<slug>.json`. Site chrome is `content/shared/nav.json` and
  `content/shared/footer.json`. A page is a list of typed **sections** (32 block types), and
  each section's fields are defined once in `src/shared/content.ts` and `src/cms/fields.ts`.
- Edits by an author land in `content/pending/` and go live when someone with the right role
  approves them in `/admin/review`. Roles and capabilities are in `src/cms/roles.ts`.
- Accounts (`content/users.json`) and the audit log (`content/activity/`) are gitignored.

**How content ships:** edit at `/admin` → the JSON under `content/` changes on disk → commit
and push → the host rebuilds. The published site reads a bundled snapshot of the JSON, and
only published pages and visible sections are in it, so a draft never reaches the browser.

The Notion mirror this site started as is retired. `npm run sync` still exists and still
works if you want a fresh snapshot from the old Notion page (needs `NOTION_TOKEN`), but
nothing on the site reads it any more.

## Environment

Copy `.env.example` to `.env.local`:

| Variable | What it does |
| --- | --- |
| `ADMIN_PASSWORD` | Unlocks `/admin`. **Server-side only** — never give it a `VITE_` prefix, or it ships in the client bundle. Unset means the editor is off. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Login and saved progress. Unset is fine: the site degrades to no login and unsaved progress rather than breaking. |
| `NOTION_TOKEN` | Only for the retired `npm run sync`. |

Run `supabase.sql` in your Supabase project to create the `module_progress` table and its
row-level security policies (every row is scoped to `auth.uid()`).

## Structure

```
content/          the database: pages/, shared/, pending/ (approval queue)
src/web/          the public site — one component per block in sections/
src/cms/          the editor: content types, validators, roles, pending changes, /admin UI
src/shared/       the block shapes both sides agree on
src/components/   layout and ui/ primitives (Collapse, Lightbox, CodeBlock, TiltCard, …)
src/context/      Supabase auth + progress providers
scripts/          cms-api.mjs (read path + dev write API) and the screenshot scripts
```

## Checks

`npm test` runs the content pipeline tests — every stored section is validated through the
same parser the editor uses, plus slugs, anchors and block starters. There are no component
snapshots and no end-to-end tests; visual checks are screenshots.

With a dev server running, `node scripts/_shot.mjs` captures a page (`PATHS`, `SCHEME=dark|light`,
`FULL=1`); `shoot.mjs`, `shoot-subpages.mjs`, `shoot-themes.mjs`, `shoot-admin.mjs`,
`hero-check.mjs` and `widecheck.mjs` cover the usual views. PNGs land in `shots/` (gitignored).

Client-side routing needs SPA rewrites — already configured for Vercel in `vercel.json`.

## Credits

Built by [Ali Koaik](https://github.com/Alikoaikk) with Claude Code — design system,
motion, and the CMS written in pair with Claude.
