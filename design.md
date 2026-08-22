# Claude-ON CMS — Design & System Documentation

The CMS is the thin editing layer that lets non-technical staff change the
Claude-ON learning site's copy, images and page structure without touching
code. This document describes what it does, how it is built, why each decision
was made — and exactly how the CMS relates to the public site.

It is written against the code in `src/cms/`, `src/shared/`, `src/web/`,
`src/pages/admin/` and `scripts/cms-api.mjs`. The architecture follows the
portable specification in `CMS-SPEC-PORTABLE.md`, adapted for this repo's
stack (Vite + React SPA rather than Next.js — the adaptations are listed in
§14, the decision log).

---

## 1. What the CMS is (and is not)

**Content model:** `pages → ordered sections`. A page is a list of sections; a
section's `type` maps **1:1** to a React component. Every band the CMS owns —
hero, tables, galleries, callouts, the nav, the footer — is a section row.

**The five operations.** Editors get exactly these verbs, and nothing else:

1. **Add** a section (it arrives at the bottom, hidden, with example words)
2. **Remove** a section (steered toward *hide* instead)
3. **Reorder** sections
4. **Change text**
5. **Change a picture**

Plus page lifecycle (create / rename / publish / delete). There is **no**
rich-text builder, drag-and-drop designer, versioning, or approval flow.
Layout, colour, motion and breakpoints are owned by the design code and are
not reachable from the editor. A request that needs a sixth operation stops
and asks.

---

## 2. The three-way source split

| Tree | Alias | Role |
|------|-------|------|
| `src/web/` | `@web/*` | The public site's section components. Nothing here renders in the editor (except inside preview frames, which is the point of the frames). |
| `src/cms/` | `@cms/*` | The editor — store, validators, field schemas, auth, API client, admin UI. Nothing here renders on the public site except the validators, which both sides share by design. |
| `src/shared/` | `@shared/*` | The **contract** — types, the registry, the section renderer. Imported by both, owned by neither. |

A `@cms` UI import inside `web/`, or the reverse, is the smell that the split
is eroding. `src/pages/` holds routes only — thin files that import their
substance from the trees.

## 3. The type contract — the four total Records

The set of section types is a TypeScript union (`SectionType`, 15 types), and
four separate maps are typed as total `Record`s over it. **Adding a type
without adding it to all four is a compile error.** That compiler enforcement
is the whole safety mechanism of this CMS; it is never weakened with
`Partial`, `as`, or a runtime fallback.

| File | Record | Answers |
|------|--------|---------|
| `src/shared/content.ts` | `SectionContent[type]` | What shape is its content? |
| `src/shared/registry.ts` | `SECTION_REGISTRY[type]` | Which component renders it? |
| `src/cms/content.ts` | `PARSERS[type]` | How is its stored blob validated? |
| `src/cms/fields.ts` | `SECTION_FIELDS[type]` | What can an editor edit, and what does a new one start as? |

### Adding a section type — the four-step rule

One commit touching exactly four places; steps 2–4 are compile errors until
done:

1. `src/web/sections/PascalCase.tsx` — a component whose props are its content
   type (`card_grid` → `CardGrid.tsx`).
2. `src/shared/content.ts` — add the type to `SectionType` + its shape to
   `SectionContent`.
3. `src/shared/registry.ts` — add the entry.
4. `src/cms/content.ts` — its validator; `src/cms/fields.ts` — its
   `SectionMeta` with a **required `starter`** that passes its own validator
   (a test enforces this, so no type can be born "Not appearing").

### Sealed vs composed

Composed (the default): every string, picture and link is a field. **Sealed**
(`ecosystem_map`, `rich_text`): the section exposes copy but never its
internal layout, motion or timing. A sealed section is still an ordinary row —
editors add, remove, reorder and hide it; they just cannot reach inside. The
editor shows a "Fixed layout" chip with one sentence explaining it.

---

## 4. How the CMS relates to the web — the whole map

This is the part that must hold without any mistakes. Every URL is owned by
exactly one system:

| Route | Owner | Rendered by |
|-------|-------|-------------|
| `/` | **CMS** (`content/pages/home.json`) | `Home` → `CmsPage` |
| `/<slug>` (any published CMS page) | **CMS** | `SitePage` → `CmsPage` |
| `/<slug>` the CMS does not own | Retired Notion mirror | `SitePage` → `DynamicPage` (falls back, then redirects home) |
| Nav (every CMS page) | **CMS** shared block `content/shared/nav.json` | chrome above `<main>` |
| Footer (**every page on the site**, bespoke ones included) | **CMS** shared block `content/shared/footer.json` | chrome below `<main>`, its own `<footer>` landmark |
| `/claude-code`, `/claude-code/<slug>`, `/claude-code/init`, `/claude-code/models/<m>`, `/claude-design`, `/login`, `/profile` | **Art-directed code** (progress tracking, curriculum choreography) | bespoke pages in `src/pages/` |
| `/admin/**`, `/preview` | The editor | gated shell / preview frame |

Rules that keep the map honest:

- **The CMS is asked first.** `SitePage` serves any published CMS page at
  `/<slug>`; only slugs the CMS does not own fall through.
- **Reserved slugs** (`src/cms/slug.ts`) mirror the route table above, so an
  editor can never create a page that looks saved but can never be reached
  (public routes) or never be opened (`new`, `nav`, `footer`, `blocks` — the
  editor's own static screens resolve before `/admin/<slug>`).
- **No dead content.** A structural test asserts every file in
  `content/pages/` sits on a slug the router will actually serve and that
  every stored section still validates. The machine-imported copies of the
  bespoke Claude Code pages were removed for exactly this reason: they were
  shadowed by real routes, so the admin claimed "On the site" for pages that
  could never render.
- **Chrome sections** (nav, footer) are real rows with real field schemas, but
  render *outside* the ordered stack and are off the add menu — adding one to
  a page would give the site a second bar.

### The read path (site) and the write path (editor)

**Reads.** The built site is static. `scripts/cms-api.mjs` provides
`virtual:claude-on-content`, baked into the bundle at build time and rebuilt
on every content change in dev (a save is on the page in front of you within
a second). It emits **published pages and visible sections only** — a draft
page or a hidden section must never ship in JavaScript anyone can read with
view-source. `src/data/cms.ts` then validates every blob through the *same*
`parseSection` the editor runs.

**Writes.** A static SPA has no server, so the same plugin serves
`/api/cms/*` while `npm run dev` runs — the stand-in for the spec's server
actions. Every route re-checks the session itself: an HTTP endpoint is
public, and the fact that the only button pointing at it sits behind a
guarded screen proves nothing about who can call it. Store, validators and
schemas are loaded through Vite's SSR pipeline, so the server runs the same
TypeScript the browser does — there is no second implementation to keep in
step.

**Production (§11 of the spec — decided).** Reads work everywhere: the
deployed site renders from the bundle. Saving needs the dev server and a
writable filesystem, then a commit + deploy publishes the change (the
git-backed variant of the spec's option C, with the commit made by a human).
Editing directly *on* production would require pointing `store.ts` at a
database or a git API — a one-module change by design.

---

## 5. Where content lives — `src/cms/store.ts`

The only module that knows. Everything above it goes through a fixed set of
functions, so moving to a database later means rewriting this one file.

```
content/pages/<slug>.json   One file per page. This is the database.
content/shared/nav.json     Site-wide chrome, rendered on every page.
content/shared/footer.json
```

Content is versioned in git: diffable, restorable, no server to back up.

### Two views of a page

| Function | Returns | Used by |
|----------|---------|---------|
| `getStoredPage(slug)` | Exactly as stored — hidden sections included, nothing validated | the **admin** (you edit the raw truth) |
| `getPage(slug)` | Ready to render — visible only, sorted, validated, broken ones dropped individually | the **site** |

The same split exists for the shared blocks (`getStoredNav`/`getNav`,
`getStoredFooter`/`getFooter`).

### Write discipline — the reliability core

- **Atomic writes**: fill a temp file, `rename` over the target. A reader sees
  the old file or the whole new one, never a torn document. Pretty-printed and
  newline-terminated so a git diff of one edit shows one line.
- **A serialised write queue**: every mutation is a read-modify-write of an
  entire file; without the queue, two overlapping saves both read the same
  starting document and the second wins wholesale. A promise chain, not a
  lock — a single Node process is all the mutual exclusion there is. One
  failure cannot wedge it.
- **Uniqueness re-checked inside the queue**: two editors creating the same
  slug at once — exactly one wins (tested).
- **Path safety**: `path.basename(slug)` before anything reaches the
  filesystem; a crafted slug cannot escape `content/` (tested).
- **Unique section ids**: ids derive from `sort_order` at add time, but
  reordering swaps sort_orders while ids stay put — so the arithmetic alone
  could mint a taken id after a move + delete. The store bumps until free
  (tested; the admin addresses sections by id).

### Two invariants worth stating out loud

- **A new page is born unpublished and empty.** A slug is a public URL;
  naming a page must not publish one in the same click.
- **A new section is born hidden**, with its type's starter content already in
  it — the editor replaces placeholder words rather than filling a blank form,
  and placeholder words can never reach the live site on their own.

---

## 6. Validation — `src/cms/content.ts`

Every stored blob passes through `parseSection` before it reaches a component
— on content coming out of the store for the site, in the admin (to flag rows
honestly), and in every preview frame. A malformed blob drops **one section,
never the page**. The same rules apply to a hand-edited file and a form
submission.

The required-vs-defaulted policy, applied consistently:

| Case | Rule | Examples |
|------|------|----------|
| Feeds an interactive element with no absence-guard | **Required** — missing drops it | `callout.cta` (dropped as a pair — no button that goes nowhere) |
| The section's whole reason for existing; renders visibly broken when empty | **Required non-empty** — empty array drops the section | `stat_row.stats`, `nav.links`, `card_grid.cards`, table rows |
| Everything else | **Defaults** to `""` / `[]` / a documented value; still renders | plain strings, tolerant arrays, every `MediaRef` |

Numbers clamp (`card_grid.columns` → 1–4); unknown enum values fall back
(`hover: "sparkle"` → `tilt`) so rows saved before a field existed render
unchanged; arrays cap so a thousand rows cannot land; identical placeholder
items all survive (components key by position — spec §16 bug 1).

---

## 7. The field schema — `src/cms/fields.ts`

`SECTION_FIELDS` declares what each type exposes to an editor. The admin
draws **every form** from it — no per-section-type form code exists anywhere.
It imports a type and nothing else — never a component, never the registry —
which is what keeps the editor's screens free of the site's three.js orb and
scroll choreography (the preview *frames* deliberately load them; that is
what frames are for).

Field kinds: `text`, `textarea`, `image` (picker, never a path), `link`
(`{label, href}`), `href` (bare target with the destination picker),
`strings`, `toggle`, `number` (min/max/unit), `select`, `group`, `list`
(min/max pin length where the design depends on it — Remove disables at min,
Add at max). `group` and `list` nest arbitrarily with no extra UI code.

Help text is where the couplings live — anything an editor cannot discover by
looking is a `help` string in their language (the nav's link-order coupling,
the "a button needs both its words and target" rule).

`starter` is **required** and does two jobs: a freshly added section renders
immediately, and the add menu previews a type by rendering its starter with
the real component. `anchor` mirrors the `id=` its component renders — a test
reads the component source and fails if the mirror drifts.

---

## 8. Authentication — `src/cms/auth.ts`

One shared password (`ADMIN_PASSWORD`), exchanged for an HMAC-signed,
httpOnly, SameSite=Lax cookie, 8-hour sessions, constant-time comparison. The
signing key is derived from the password, so changing it invalidates every
session. **No password set ⇒ the editor is OFF, not open.**

Said out loud: there is no per-editor identity, so attribution is impossible
and the audit trail is git history alone. Proportionate for learning-site
copy; never put customer data behind it.

---

## 9. The admin UI — "Studio"

The gate (`src/cms/ui/AdminLayout.tsx`) wraps everything under `/admin`, so a
screen added later is guarded without remembering to check. Three states: no
password set → "the editor is switched off", with the fix; signed out → the
sign-in card (errors return as state, shown next to the field); signed in →
glass top bar + sidebar (pages biggest-first, ties by title; site-wide
blocks; the block library) + working area. `noindex` on every screen. Its own
light/dark/system theme, scoped to `.cms` tokens — a site restyle never
reaches the editor.

**Dashboard** — the site at a glance: page count, total blocks, and **hidden
blocks** (the health check: if that number surprises you, something is off
before you open a page), the pages table, and a card for each site-wide
block.

**Page editor** (`/admin/<slug>`) — the page's CONTENTS on the left (position
numbers `01, 02…`, the type's friendly label + chips, **the section's own
words** quoted via `sectionExcerpt` — fifteen rows labelled "Card grid" are
indistinguishable to someone who thinks in headlines — and the type's
one-line description; ↑ ↓ / hide / edit per row), **the add menu below the
list**, shelved by category, every choice a real rendered preview; and the
page ITSELF on the right — a sticky, self-scrolling rail (publish switch,
name, description, immovable address, delete zone — whose confirmation says
that links pointing at a deleted page cannot be found for you).

**"Showing" but "Not appearing".** The editor runs the *same validator the
site runs*; a visible row that fails validation gets a "Not appearing" chip
and a sentence telling the editor how to bring it back. The public-side
rescue is silent by design — the editor is exactly where it must not be.
Hidden rows tint warm (colour **and** the word "Hidden", never colour alone;
not dimmed — dimming pushes muted text below its contrast floor).

**Section editor** (`/admin/<slug>/<id>`) — the live preview above the words
(left), and a sticky rail (right): a "This block" facts card (Showing/Hidden,
position *N of M*, its reference id), every **top-level** toggle/select/
number under "Settings" (a control inside a list item stays beside its
siblings), and the delete zone. The save bar is sticky to the bottom and
carries the dirty indicator (`aria-live="polite"`), computed from exactly the
serialisation a save submits — "Unsaved changes" can never disagree with what
saving would do. The form holds the whole content blob as one state object,
schema-drawn by `SectionForm`.

**Pickers.**

- *Images* (`ImagePicker`): there is no path field — you pick a picture
  already on the site (grouped by folder, with name and size) or send one
  from your computer; the path is filled in for you. Opens in place, not in a
  modal. Alt text stays typed — nothing can generate it; empty alt is valid
  (a decorative image). A picture uploaded in one field appears in every
  other picker immediately, before any save.
- *Destinations* (`DestinationPicker`): a free-text box **beside** a dropdown
  of the destinations that actually exist — built from the content itself, so
  a page created a minute ago is offered and a deleted section stops being.
  The dropdown is an action, not a state: it fills the box and snaps back.
  Under the box, one line says what the value resolves to ("Goes to …" / "An
  address on another site." / "Empty — this link will not appear." / "Not a
  page or section on this site…"). Anchors are page-absolute (`/#products`);
  offline destinations are offered but flagged.

**Media** (`src/cms/media.ts`): listing `public/` *is* the library — no index
to keep in step. Uploads land in `public/uploads/` (kept apart from the
site's own art), 8 MB cap, image extensions only, names sanitised to a single
safe segment, collisions numbered rather than overwritten, temp-then-rename
writes. Rejections return a sentence, never an exception — the picker sits in
a form holding unsaved edits.

---

## 10. Live previews

Editors preview sections by **rendering them for real** — an abstract sketch
drifts the moment anyone restyles anything; a real preview cannot.

Both the add menu and the edit screen load `/preview` in an `<iframe>` at a
fixed **1280px logical width**, scaled down by a measured factor — a small
photograph of the real band with desktop proportions, not a phone-width
version, which is a different design. A frame, because sections own
fixed-position motion and a WebGL canvas that would otherwise drive the
editor's own document — and because inside one, a section meets the same
root layout, fonts and tokens the public site gives it.

The frame contract (`LivePreview` ↔ `PreviewPage`):

- Content travels by `postMessage`, **origin-checked both ways**.
- Height, two modes: the add menu passes a fixed height and the box is sized
  by `aspect-ratio` — resolved during the first layout, before any
  JavaScript, so cards never shove each other down the page as frames load.
  The edit screen follows the section's **real height**, reported back by the
  frame, with a ±8px deadband to ignore ResizeObserver chatter.
- Frames load a screen and a half early (`IntersectionObserver`,
  `rootMargin: 1200px`) — never native `loading="lazy"`, which reads as
  scrolling into empty boxes. A frame never scrolled to is never loaded.
- A pulse stands in until the frame draws — behind it, not swapped for it.
- `pointer-events: none`, `tabIndex={-1}`, `aria-hidden` — nothing in a
  preview is usable; a click on a link inside one would navigate the frame
  away from the thing being previewed.

**An honest preview**: everything renders through the same validator, so a
block that would not appear on the page does not appear in its preview
either — a "nothing to show yet" panel says why. Scroll-driven sections
(`ecosystem_map`) set `noLivePreview` and explain themselves. The nav shows
no preview at all: it floats over whatever page it is on; alone it is a strip
of links over an empty box.

---

## 11. Testing — `npm test`

The content pipeline and nothing else (no snapshots, no e2e). Alongside the
validator/store/media/excerpt behaviour suites, the **structural tests** stop
the architecture rotting:

- every type has a registry entry, a validator and a field schema — reported
  in the editor's language;
- every declared `anchor` matches the `id` its component really renders (the
  component source is read);
- every `starter` passes its own validator and produces words for its row;
- every `select` option offered survives validation;
- no form writes the same key twice;
- **every stored section in every real content file survives validation** —
  nothing on the live site is being silently dropped;
- no stored page sits on a slug the router already owns;
- six identical placeholder items all survive;
- store: atomicity, the queue (overlapping saves both land), concurrent
  same-slug creation, id uniqueness after moves, path traversal, `home` is
  undeletable.

---

## 12. Bugs the spec warned about, and where they stand here

| Spec §16 | Status |
|----------|--------|
| 1. React keys collide on placeholder content | Components key by position; validator test pins six identical items surviving |
| 2. Validator silently drops half-filled items | Said in field help ("a link needs both its words and a destination"); the pair-dropping is tested |
| 4. Nav marker reads scroll position during smooth scroll | A click **commits** its destination and holds measurement ~1.6s until the page arrives; wheel/touch cancels the hold (`src/web/sections/Nav.tsx`) |
| 9. "Showing" but not rendering | Surfaced as "Not appearing" in both the page list and the edit screen |

(3, 5, 6, 7 concern patterns this site does not currently use; 8 — the 375px
sweep — is a site-wide visual check outside the CMS.)

---

## 13. The editor runbook — hand this to the staff

- **Signing in.** Open `/admin`, type the shared password. If it says the
  editor is switched off, the dev server isn't running or the password isn't
  set — ask a developer.
- **The dashboard.** Three numbers: pages, blocks, and blocks *hidden*. Hidden
  means kept but not showing — if that number isn't what you expect, look
  before you edit.
- **Opening a page.** The list on the left is the page, top to bottom, in
  order. Each row quotes its own words so you can find the block you mean.
- **The things you can do to a block:** change its words, change its
  pictures, move it up or down, hide it. Hiding deletes nothing.
- **Adding a block.** Scroll below the list — every block is shown as it will
  really look. It arrives at the bottom, hidden, with example words. Make it
  yours, then switch it on.
- **"Not appearing."** The block is switched on but missing something it
  needs. Open Edit, fill in every field, save — it comes back on its own.
- **Pictures.** Pick one already on the site, or send one from your computer.
  Never type an address. The "describe it" line is for people who cannot see
  the picture — write one short sentence; leave it empty only if the picture
  is decoration.
- **Links.** Use the "Pick…" dropdown beside the box. The line underneath
  tells you where the link really goes — read it. "Not live yet" means the
  page or block exists but is currently off the site.
- **Creating a page.** It starts empty and off the site. Publishing is a
  separate, deliberate click in the right-hand rail.
- **Deleting.** Deleting is permanent, and links pointing at a deleted page
  will not be found for you — prefer taking a page off the site.
- **The site menu and footer.** One edit changes every page. Keep the menu's
  links in the same order as the sections down the page — the bar highlights
  the link whose section you are reading by walking the list from the top,
  and hiding a section does not remove its link.
- **What you cannot change, and who to ask:** colours, layout, animation,
  anything inside a "Fixed layout" block, and the Claude Code learning pages
  — those are built by hand.
- **When your change goes live:** saving updates the site running next to the
  editor immediately. The public site updates when a developer commits and
  deploys the content.

---

## 14. Decision log

| # | Decision | Status | Detail / what changes if wrong |
|---|----------|--------|-------------------------------|
| 1 | **Vite SPA, not Next.js.** The spec is written for server components + server actions; this site is an existing Vite SPA. Server actions → a dev-server middleware; server-rendered reads → a build-time virtual module; route-level code splitting for `/preview` → one SPA bundle (chunks shared anyway). | Deviation, deliberate | Moving to Next would restore per-route splitting and real server writes; the store/validators/schemas move unchanged. |
| 2 | **Production writes** = spec §11 option C-by-hand: edit locally on the dev server, commit, deploy. | Assumed | If editors must edit *on* production, point `store.ts` at Postgres/a git API — one module. |
| 3 | **Bespoke pages stay bespoke.** `/claude-code` and its curriculum are art-directed and wired to the Supabase progress tracker; serving them from generic CMS sections would be a downgrade. The CMS reaches them through links; their machine-imported CMS copies were deleted (git history keeps them). | Decided | If the curriculum should become editable, its pages need their own (sealed) section types first. |
| 4 | **Drafts never ship.** The public bundle carries published pages / visible sections only (the virtual module prunes). Previously the whole `content/` tree was bundled. | Fixed | — |
| 5 | **Icons**: the editor uses `lucide-react`, which the site already ships — the spec's "no icon package" rule exists to avoid *new* dependencies, and hand-drawn SVGs would duplicate an existing one. | Deviation, justified | — |
| 6 | **`image` field kind** binds the `src` string, with alt text as a sibling typed field (see `idea_board`). The spec packages `{src, alt}` as one field; the behaviour (picker, alt never generated, empty alt valid) is identical — only the packaging differs, and repackaging would churn stored content shapes. | Deviation, cosmetic | — |
| 7 | **`/preview` is public but inert**: an SPA cannot 404 server-side; the route renders a blank page and only accepts same-origin messages, so nothing leaks. | Deviation, harmless | — |
| 8 | **Saves reload open tabs in dev** (the content module rebuild triggers a full reload). The site next door shows the saved words instantly; an admin screen mid-edit comes back on the saved state. | Accepted | — |
| 9 | The **Blocks library** (`/admin/blocks`) is a fifth screen beyond the spec — a browsable, searchable kit of every block, added before this rebuild. Kept; its slug joined the reserved list (it was shadowing `/admin/blocks` vs `/admin/<slug>`). | Kept | — |
| 10 | The old **Notion mirror** (`generated.json`, `DynamicPage`, the bespoke sub-pages' data) remains for the routes the CMS does not own. `npm run sync` stays retired; `npm run import-content` re-imports the snapshot for CMS-owned pages only. | Status quo | — |

---

## 15. The Makefile

A thin convenience wrapper over the npm scripts — never the source of truth
for how the project builds. `make up` starts the dev server in the background
and waits until it genuinely answers (refusing a port a stranger holds);
`make down` kills the whole process group so no vite child is orphaned;
`make check` = typecheck + lint + test + build. State lives per-port in
`.run/dev-<port>.pid`.
