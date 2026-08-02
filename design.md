# Way CMS — Design & System Documentation

The CMS is the thin editing layer that lets non-technical bank staff change the
Way marketing site's copy, images and page structure **without a deploy**. This
document describes what it does, how it is built, and why each decision was
made.

It is written against the code in `src/cms/`, `src/shared/` and `src/app/admin/`.
Where a decision was recorded, the relevant `CLAUDE.md §12` question is cited.

---

## 1. What the CMS is (and is not)

**Content model:** `pages → ordered sections`. A page is a list of sections; a
section's `type` maps **1:1** to a React component. Every visible band on the
site — hero, feature grid, footer, nav — is a section, and every section type is
represented in the CMS.

**The four operations.** Editors get exactly four verbs, and nothing else:

1. **Add** a section
2. **Remove** a section (steered toward *hide* instead)
3. **Change an image**
4. **Change text**

Plus page lifecycle (create / rename / publish / delete pages) and reorder /
hide, which are compositions of the same primitives. There is **no** rich-text
builder, drag-and-drop designer, versioning, or approval flow. A request that
needs a fifth operation stops and asks (`CLAUDE.md §5`, §13).

**What it is not:** it holds no banking data, no customer login, no account
information. The only data the public site collects is a lead-capture email. The
editor is for marketing copy and imagery only, and the auth model is sized to
exactly that (§8 below).

---

## 2. The three-way source split

The repo divides into three trees, and every import states which side of the
boundary it reaches for:

| Tree | Alias | Role |
|------|-------|------|
| `src/web/` | `@web/*` | The public site — section components, primitives, motion, tokens. Nothing here renders in the editor. |
| `src/cms/` | `@cms/*` | The editor — store, validators, field schemas, auth, actions, admin UI. Nothing here renders on the public site. |
| `src/shared/` | `@shared/*` | The **contract** between them — types, the registry, the section renderer. Imported by both, owned by neither. |

A `@cms` import inside `web/`, or the reverse, is the smell that the split is
being eroded.

`src/app/` holds routes only — Next.js requires that path, so it cannot move.
Those files are thin and import their substance from the two trees.

> **A true two-app split is blocked on storage** (`CLAUDE.md §12 Q29`): content
> lives in JSON files on the local filesystem, so two separately-deployed apps
> would have two filesystems and an editor's saves would never reach the site.
> Database first, then the deploy split — in that order.

---

## 3. Where content lives — `src/cms/store.ts`

**`store.ts` is the only module that knows where content is stored.** Everything
above it goes through a fixed set of functions, so moving to a real database
later means rewriting *this one file* and nothing else — no ORM, no query
builder, no migration tool.

### Storage layout

```
content/pages/<slug>.json     One file per page. This is the database.
content/shared/nav.json       Site-wide blocks — rendered on every page.
```

Content is **versioned in git**: diffable in a pull request, restorable with
`git revert`, and needing no server to provision or back up.

A **page file** (`StoredPage`):

```jsonc
{
  "slug": "home",
  "title": "Way",
  "description": "…",
  "published": true,
  "sections": [
    { "id": "hero-10", "type": "hero", "sort_order": 10, "visible": true, "content": { … } }
  ]
}
```

A **shared block** (`StoredShared`) is the same shape as a section row minus
`sort_order` (there is no list to be ordered within).

### Pages vs. shared blocks

- A page's sections belong to that page and nothing else.
- A **shared block** is one row every page renders — the **nav** today. It is
  stored apart from any page so that adding a second page does not mean copying
  the nav into it and keeping two copies in step.
- The **footer** is *not* yet shared: it is still a section row on each page, so
  its legal note is duplicated per page — flagged as a compliance risk
  (`CLAUDE.md §12 Q29`, "ask before the second edit to footer copy").

### Two data views of a page

| Function | Returns | Used by |
|----------|---------|---------|
| `getStoredPage(slug)` | The page **exactly as stored** — hidden sections included, nothing validated. | The **admin UI** (you edit the raw truth). |
| `getPage(slug)` | The page **ready to render** — visible sections only, sorted, each content blob validated; broken sections dropped individually. | The **public site**. |

The same split exists for the nav: `getStoredNav()` (raw, for editing) vs.
`getNav()` (rendered, or `null` when hidden / missing / invalid).

### Write discipline — the reliability core

Two mechanisms protect the JSON-file store, and both matter:

**1. Atomic writes (`writeJsonFile`).** Every write fills a temp file, then
`rename`s it over the target. `rename` within a directory is atomic on POSIX, so
a reader sees either the old file or the complete new one — never a half-written
document. A plain `writeFile` truncates first, and a crash mid-write would lose
the *whole page*, not one section. Files are written pretty-printed and
newline-terminated so a git diff of an edit shows only the changed line.

**2. A serialized write queue (`serialise`).** Every mutation is a
read-modify-write of an **entire** content file. Without serialization, two
overlapping saves both read the same starting document and the second write wins
wholesale — so hiding section A while saving section B would silently revert one
of them. All writes chain through a single promise queue:

```ts
let writeQueue: Promise<unknown> = Promise.resolve();
function serialise<T>(job) {
  const run = writeQueue.then(job, job);
  writeQueue = run.then(() => undefined, () => undefined); // one failure can't wedge the queue
  return run;
}
```

It is a promise chain, not a real lock: a single Node process is all the mutual
exclusion there is to have. It does **not** protect against a second process
editing `content/` at once — the atomic rename is what keeps that from
corrupting a file.

`mutate(slug, change)` is the single write path for a page: read → apply → write,
all inside the queue, so the document `change` sees is the one written back.

### The store's public API

| Function | What it does |
|----------|--------------|
| `checkSlug` / `createPage` | Validate a slug, create an **empty, unpublished** page. |
| `updatePageMeta` | Rename a page, reword its title/description. Slug is immovable. |
| `setPagePublished` | Whole page on/off the site. Nothing deleted. |
| `deletePage` | Permanent. `home` is refused. |
| `listPages` / `getStoredPage` / `getPage` | Read views described above. |
| `updateSectionContent` | Replace one section's content wholesale. |
| `setSectionVisible` | Hide/unhide — content and position kept. |
| `moveSection` | Move up/down by **swapping neighbours' `sort_order`** (no renumber, gaps of 10 preserved for inserts). |
| `addSection` | Add at the bottom, **hidden**, with starter content. New id is `<type>-<highest+10>`. |
| `deleteSection` | Permanent. UI steers to hide instead. |
| `getStoredNav` / `getNav` / `updateNav` / `setNavVisible` | The shared nav's read/write pair. |

### Slug safety

- `pageFile()` runs `path.basename()` so `..` and nested paths can't reach the
  filesystem — a slug is always a single path segment.
- **Reserved slugs** are refused because a real route already answers there and
  the page could never be reached: `admin`, `api`, `_next`, `static`, `preview`
  (public route shadowed), and `new`, `nav` (editor route shadowed). `home` is
  taken by definition (it is the root route).
- Slug uniqueness is re-checked **inside the write queue**, not just in the
  action — otherwise two editors adding the same name would both pass a check
  made outside the queue and the second write would replace the first page.

---

## 4. The section contract — `src/shared/`

Adding or changing a section type touches typed `Record<SectionType, …>`
structures across the codebase, and **the type system enforces completeness**:
adding a value to `SectionType` without the matching entries is a *compile
error*. This is the enforcement mechanism; it is never weakened with `Partial`
or a cast.

The four total records a section type must satisfy:

| File | Record | Answers |
|------|--------|---------|
| `src/shared/content.ts` | `SectionContent[type]` | What shape is its content? |
| `src/shared/registry.ts` | `SECTION_REGISTRY[type]` | Which component renders it, and its palette mode? |
| `src/cms/content.ts` | `PARSERS[type]` | How is its stored blob validated? |
| `src/cms/fields.ts` | `SECTION_FIELDS[type]` | What can an editor edit, and what does a new one start as? |

### `content.ts` — the type contract

- `SectionType` — the union of all section types (18 today).
- `SectionContent` — one entry per type giving its exact content shape. These
  are the component props contracts **and** the CMS `content` JSON shapes; the
  same types will validate rows if the store moves to a database.
- `Section<T>` — a validated row. Written as a distributive conditional
  (`T extends SectionType ? … : never`) so TS distributes it into a real union
  of variants and `if (section.type === "hero")` narrows `section.content` too —
  which is what lets `SectionList` pass content to each component without a cast.
- `MediaRef` is `{ src, alt }` where `src` is a **URL** usable directly by
  `next/image`. CMS rows store `{ path, alt }` (a storage path); the resolution
  from `path` → URL happens before content reaches a component, so no section
  component changed for the CMS to exist (`CLAUDE.md §12 Q20`).
- `ButtonHover = "fade" | "sweep"` — an editor-facing choice whose allowed
  values live in the contract, not in the button (`§12 Q33`).

### `registry.ts` — type → component

`SECTION_REGISTRY` maps each type to its `Component`, a documentation-only
`mode` (`primary` / `secondary` / `tertiary` — declared here, never an editor
field, `§7`/`§12 Q9`), and an optional `runsOn` (two adjacent sections of the
same type read as one band by dropping the second's top padding).

The registry does **not** drive styling: every section component hardcodes its
own background/text classes. The `mode` field is a reference for what each type
is *supposed* to be. `card_showcase` (Sage) and `testimonial` (Blush) don't
cleanly match a named mode and are flagged rather than silently forced (`§12 Q22`).

### `SectionList.tsx` — the renderer

Renders validated sections in order. By the time a section reaches it,
`parseSection` has already dropped anything unrenderable, so the unknown-type
branch is a belt-and-braces `return null` — render nothing rather than take the
page down.

---

## 5. Validation — `src/cms/content.ts`

**Every stored blob is validated at the section boundary before it renders.** A
malformed blob drops **one section, never the page** (`CLAUDE.md §11.2`). The
same rules apply to a hand-edited JSON file and to a form submission.

`parseSection(row)` returns the validated `Section`, or `null` to drop it:

- `row.type` is typed `string` (not `SectionType`) on purpose — the value comes
  from a JSON file TS never checked, so an unrecognised type is a real runtime
  possibility. It is looked up guardedly; an unknown type is dropped with a
  dev-only warning, never a thrown `undefined(...)`.
- `PARSERS` is a total `Record<SectionType, …>` — a new type with no parser is a
  compile error.

### The required-vs-defaulted policy

Applied consistently across every parser:

| Case | Rule | Examples |
|------|------|----------|
| Feeds an interactive element with no absence-guard | **Required** — missing drops the section | a `Cta`, `card_showcase`'s whole card object |
| Is the section's entire reason for existing and renders visibly-broken when empty | **Required non-empty** — empty array drops the section | `stat_row.stats`, `how_it_works.steps`, `newsroom.articles`, `nav.links`, `offer_list.offers` |
| Everything else | **Defaults** to `""` / `[]` / `undefined`, section still renders | plain strings, tolerant arrays, all `MediaRef` fields |

### Notable validator behaviours

- **`media()`** requires `src` but allows empty `alt` (a decorative image is
  `alt=""`).
- **`buttonHover()`** — anything not `"sweep"` falls back to `"fade"`, so rows
  saved before the field existed render unchanged.
- **`device_showcase`** — trims to 1–3 phones; each phone's parts are optional
  independently (screenshot without copy still shows the screenshot).
- **`card_showcase`** — always returns **exactly two** cards (pads short, trims
  long) so the fan component never has to test the length; an empty card comes
  back empty rather than absent.
- **`info_card`** — back-compat: reads the *old single-card* `{title, body}`
  shape and wraps it in a list, so a card saved before the block held a list
  survives. Caps at 12.
- **`button_row`** — drops half-filled buttons (no text or no target), caps at
  6.
- **`testimonial`** — caps at 4 people; reads an old single `{quote, author,
  detail}` row as the first person; `intervalSeconds` clamps into `[3, 60]` with
  `0` meaning "never on its own", and an **empty string is treated as "unset"**
  (default 7s) rather than `0`, so clearing the field to retype doesn't silently
  stop the rotation.

---

## 6. Field schemas — `src/cms/fields.ts`

**`SECTION_FIELDS` declares what each section type exposes to an editor.** The
admin UI reads it to draw every form — a section's editable surface is declared
once, and **no per-section-type form code exists anywhere** (`SectionForm` is
schema-driven).

This module **imports nothing but a type.** Loading it never pulls in the section
components, the WebGL glass renderer, or anything the public page needs — opening
the editor stays cheap. (The one exception is the live-preview iframes, which
deliberately *do* render real components; see §9.)

### Field kinds

`text`, `textarea`, `image`, `link` (`{label, href}`), `href` (a bare link
target with the destination picker), `strings`, `toggle`, `number` (with
`min`/`max`/`unit`), `select` (fixed options), `group` (nested object), and
`list` (repeating objects, with `min`/`max` pinning length where the design
depends on it).

### `SectionMeta`

Each type carries: a `label` and `description` (what editors see instead of the
type name), a `category` (which shelf of the add menu — Building blocks /
Content / Lists & grids / Conversion & closing / Site-wide), an optional
`anchor` (the `#id` its component sets, mirrored here because this module imports
no component — kept in step so link fields can offer real destinations), a
`sealed` flag, `noLivePreview` / `previewImage` for scroll-sequence sections that
can't preview in an iframe, and a **required `starter`**.

**`starter`** is the example content a freshly added section begins with instead
of `{}`. It is required because it does two jobs:

1. A new section renders immediately, so the editor edits words rather than
   filling a blank form — and is never born "Not appearing".
2. The add menu previews a type by rendering its starter with the real
   component, so a type without a starter would be an empty card.

A test asserts **every starter passes its own validator**, so adding a section
type cannot ship a placeholder that fails to render. New sections start **hidden**
either way, so placeholder words never reach the public site on their own.

### Add-menu choices

`SECTION_CHOICES` is derived from `SECTION_FIELDS`, filtered by `NOT_ADDABLE`
(the `nav` — site-wide chrome; adding one to a page would give it a second bar,
so it is off the menu but still needs a schema to draw its edit form).

---

## 7. Sealed vs. composed

- **Composed** (default): every string, image and link is a CMS field.
- **Sealed**: exposes copy (headline, per-phone titles) but never internal
  layout, motion or timing. `device_showcase` and `card_story` are sealed.

A section is sealed if either test fails: (a) could an editor change a field and
have the layout stay correct at every breakpoint with no designer looking? (b)
does the motion depend on a fixed element count, order or aspect ratio? A sealed
component is **still a CMS row** — editors add, remove, reorder and hide it; they
just cannot reach inside. "Sealed" means *fixed structure*, not literally *one
field* (`§12 Q24`).

---

## 8. Authentication — `src/cms/auth.ts`

One shared password in `ADMIN_PASSWORD`, exchanged for a signed, `httpOnly`
session cookie. **No auth library, no user table, no password-reset flow** — for
a handful of bank staff editing marketing copy, that is the proportionate thing.

- **HMAC-signed cookie, no dependency.** The signing key is derived from the
  password (`HMAC(password, "way-cms-session-v1")`); the cookie is
  `expiry.HMAC(key, expiry)`. Sessions last 8 hours. Comparison is constant-time
  (`timingSafeEqual`).
- **Changing the password invalidates every existing session** (the key is
  derived from it).
- **No password set ⇒ admin is OFF, not open.** A missing env var is never a way
  in.
- **Deliberately not enough for anything beyond marketing content.** There is no
  per-editor identity, so attribution is impossible and the only audit trail is
  git history. This must be said before anyone proposes putting customer data
  behind it.

---

## 9. The admin UI — `src/app/admin/` + `src/cms/ui/`

### The gate and shell (`admin/layout.tsx`)

Everything under `/admin` renders inside this layout, so an unauthenticated
visitor gets the sign-in screen instead of any page below — **including pages
added later, without each having to remember to check**. `dynamic =
"force-dynamic"` (a cached admin screen would show stale copy) and `robots:
noindex` (the editor is never indexed). It is deliberately plain: brand tokens
for legibility, none of the public site's chrome, motion or WebGL, and it imports
no section component. The signed-out screens use the approved white-on-Midnight
wordmark pairing.

### Screens

| Route | Screen |
|-------|--------|
| `/admin` | Dashboard: sidebar lists pages **biggest-first** (ties by title, so order never reshuffles between renders). |
| `/admin/new` | Create a page — slug auto-derived from the name, still editable. |
| `/admin/[slug]` | The page editor (see below). |
| `/admin/[slug]/[sectionId]` | The section edit screen. |
| `/admin/nav` | Edit the site-wide nav. |
| `/admin/loading.tsx` | Instant skeleton — also what lets Next prefetch the dynamic route. |

### The page editor — two columns

- **Left: the page's CONTENTS.** Sections top-to-bottom in page order. Each row
  **quotes its own words** (`sectionExcerpt`), because fifteen rows labelled only
  "Feature grid" are indistinguishable to someone who thinks in headlines. Each
  row has reorder ↑↓, hide/show, and Edit.
- **Right: the page ITSELF** — a sticky, self-scrolling rail with the publish
  switch, page name/description, the (immovable) web address, and the delete
  zone. These are about the page as a whole, and the rail stays reachable from
  anywhere in a long list.

**"Showing" but "Not appearing".** The editor runs the *same validator the site
runs*, so a section that is visible but fails validation (a CTA missing its link,
a stats row with no figures) is flagged with a "Not appearing" chip and an
explanation — turning a silent, public-side rescue into a visible one where the
editor can fix it. Hidden sections tint Terracotta (colour **and** a "Hidden"
chip — `§9`: wording, not colour alone; not dimmed, because dimming pushed muted
text below the contrast floor).

### The section form (`SectionForm.tsx`)

Schema-driven from `SECTION_FIELDS` — no per-type form code exists. The whole
section's content is held in React state as one object and submitted as **JSON in
a single hidden input**. That keeps arbitrarily nested lists (the footer's
columns each holding their own links) working without inventing a form-encoding
scheme, and hands the server action exactly the shape the validator expects.

- `action` is a prop, so the same form saves a section on a page or the
  site-wide nav (which ignores `slug`/`sectionId`).
- Every top-level ON/OFF switch, dropdown and number sits in a right column
  ("Settings"), leaving words and pictures on the left. This works without nested
  forms because **no field input carries a `name`** — everything flows through
  state into the one hidden `content` input, so switch inputs can sit outside the
  `<form>` and the delete zone can keep its own `<form>`.

### Live preview (`§12 Q45`, `Q47`)

Sections preview by **rendering for real**, not by a hand-drawn sketch:

- The add menu shows each type rendered by its real component (from its
  `starter`).
- The section edit screen carries a live block above the form that redraws as
  you type, unsaved edits included.

Both load `src/app/preview` in a scaled-down `<iframe>` at 1280px logical width —
a frame because sections own fixed-position motion, scroll behaviour and a WebGL
canvas that would otherwise drive the editor's own document, and because inside a
frame a section meets the same root layout, fonts and tokens the public site
gives it. Everything renders through `parseSection`, so a block that wouldn't
appear on the page doesn't appear in its preview either. Frames start loading a
screen and a half early (`IntersectionObserver`), and scroll-sequence sections
opt out (`noLivePreview`) in favour of a static screenshot.

Consequences: the abstract sketch component was **deleted** (a real preview can't
drift from the design, so the "a design change doesn't propagate into the CMS"
rule now costs nothing), `starter` became required, and `preview` joined the
reserved slugs.

---

## 10. Media — `src/cms/media.ts`

The picture library, and the only module that knows where pictures live.

- The library **is** the files under `public/` — listing the directory is
  listing the library; there is no index to keep in step. A component's `src` is
  the path the browser asks for.
- "Change an image" is a **path swap** — editors pick from a picker over the
  pictures on the site, they never type a path.
- Uploads land in `public/uploads/` (kept apart from `public/brand/`, which came
  from `assets/` at 300 DPI and is not an editor's to overwrite). Uploads:
  8 MB cap, image extensions only, filenames sanitized (`safeFileName` strips
  directories and unsafe characters), colliding names get a number rather than
  overwriting, and the same temp-then-rename atomic write as the store.

---

## 11. Link destinations — `src/cms/destinations.ts`

So link fields offer real destinations instead of asking an editor to remember
that the features band answers to `#features`.

- Built **from the content itself** — the pages that exist and the sections
  actually on them — so a page created a minute ago is offered and a deleted
  section stops being. Nothing is a hardcoded URL list.
- Section anchors come from `SECTION_FIELDS[type].anchor` (which mirrors the
  component's `id`); a test reads the components and fails if the mirror drifts.
- Anchors are **page-absolute** (`/#features`, not `#features`) because the nav
  is site-wide and a bare hash scrolls nowhere from another page (`§12 Q31`).
- Off-site destinations (unpublished pages, hidden sections) are still offered
  but flagged `offline`, because they may be about to be switched back on.
- Free text is always allowed, for external addresses.

---

## 12. Server actions — `src/cms/actions.ts`

Every write the admin UI can perform. **Each one re-checks the session itself** —
a server action is a public HTTP endpoint, so the fact that the only button
pointing at it sits behind a guarded layout proves nothing about who can call it.

`assertSignedIn()` redirects to `/admin`; `refresh(slug)` revalidates the public
layout and the admin view after a change.

Notable shapes:

- `signInAction` and `createPageAction` **return state** (for `useActionState`)
  instead of redirecting on failure, because the form has to display the error —
  a wrong password or a bad slug shows next to the field, not as a silent reload.
- `uploadImageAction` **returns a value** rather than redirecting: the picker is
  a live control inside a form holding unsaved edits, so navigating would throw
  them away. It never throws — an editor who picked a 40 MB photo gets a
  sentence, not a crashed form.
- `saveSectionAction` / `saveNavAction` parse the hidden `content` JSON and
  redirect back with a `?saved=` / `?error=json` marker.
- Page lifecycle actions (`createPageAction`, `togglePublishedAction`,
  `deletePageAction`, `updatePageMetaAction`) enforce that a new page is born
  **unpublished** and publishing is always a separate, deliberate click.

---

## 13. Revalidation (planned)

The public content routes use `export const revalidate = 60` (ISR), with a
Supabase Database Webhook on `pages`/`sections` posting to
`/api/revalidate?secret=$REVALIDATE_SECRET` → `revalidatePath`, so editors see
changes without a redeploy. In the current filesystem store, writes call
`revalidatePath` directly from the server actions.

---

## 14. Testing

Per `CLAUDE.md §10`, tests cover the **content pipeline and nothing else** — no
component snapshots, no e2e, no visual regression before the deadline. The suite
(`vitest`) lives alongside the code:

- `content.test.ts` — the section-schema validators.
- `store.test.ts` — the store's read/write/queue behaviour.
- `media.test.ts` — filename sanitization and the library listing.
- Plus the headline parser (`src/web/headline.ts`).

Cross-cutting assertions worth naming: every `starter` passes its own validator;
every dropdown option offered by a field survives validation; the
`SECTION_FIELDS[type].anchor` mirror matches each component's real `id`.

---

## 15. Known limitations & open decisions

| # | Limitation | Detail |
|---|-----------|--------|
| **Production writes** | **Blocks editing in production** (`§12 Q30`). | `store.ts` and `media.ts` need a **writable filesystem**. Vercel's serverless runtime has none, and `public/` is served from the build output. **Reads work everywhere** (the site renders fine); **saving and uploading do not on Vercel**. The fix is to point `store.ts` at a network Postgres (`DATABASE_URL`) or make saves commit to GitHub — a single-module change, blocked on choosing a database host. |
| **Footer duplication** | Compliance risk (`§12 Q29`). | The footer is a section row on *each* page, so the same legal note lives in two files. Making it shared is a small change but an architecture change — needs a yes before the second edit to footer copy. |
| **No per-editor identity** | (`§8` above). | One shared password; attribution comes only from git history. Never put customer data behind it. |
| **Concurrent editors** | (`§3`). | The write queue serializes writes within one Node process only; it does not guard against a second process editing `content/` — the atomic rename prevents corruption, not lost updates. |
| **375px horizontal scroll** | Pre-existing, small, unowned (`§12 Q44`). | A footer link chip overruns the viewport at 375px. Unrelated to the CMS itself. |

---

## 16. Adding a section type — the checklist

All in one commit; steps 2–4 are compile errors until done (`CLAUDE.md §5`):

1. **`src/web/sections/PascalCase.tsx`** — server component, props are its
   content type. Name matches the CMS type (`feature_grid` → `FeatureGrid.tsx`).
2. **`src/shared/content.ts`** — add the type to `SectionType`, add its shape to
   `SectionContent`.
3. **`src/shared/registry.ts`** — add the entry (component + mode);
   **`src/cms/content.ts`** — add its validator to `PARSERS`;
   **`src/cms/fields.ts`** — add its `SectionMeta` (label, description, category,
   `anchor` if it sets an `id`, and a **`starter`** that passes its own
   validator). All three are total `Record`s, so step 2 without them won't
   compile.
4. **(Database path, when live)** — extend the `section_type` enum and seed an
   example row, in two migrations (`docs/CMS.md §4.1`).

---

## 17. Design principles, distilled

- **One module owns storage** (`store.ts`). Swapping to a database is a
  one-file change.
- **Validate at the boundary, degrade gracefully.** A bad blob drops its own
  section, never the page. Missing optional fields render a sensible subset or
  nothing — never a throw.
- **The type system enforces completeness.** Four total `Record`s make an
  incomplete section type a compile error, not a runtime gap.
- **The CMS follows the content contract, not the design.** A restyle stops at
  `src/web/`; only a changed *content shape* (a field added/removed/renamed)
  touches `src/cms/`.
- **Four operations, no fifth without a yes.** No admin scope creep, no
  dependencies without asking.
- **Editors think in words, not component names.** Rows quote themselves, links
  offer real destinations, previews render the real thing, and every screen
  says what a button *does*.
- **Auth sized to the job.** A shared password for marketing copy — and an
  explicit refusal to be trusted with anything more.

---

## 18. How the website looks

The public site is a static, single-column stack of full-bleed **bands**, one
per section, rendered top-to-bottom in the order the CMS gives. The look is
driven entirely by the brand tokens (`src/web/styles/tokens.css`) and the shared
`Section` primitive — no section invents a colour, size, or grid.

### 18.1 The visual language in one paragraph

A dark, calm, product-led marketing site. Bands alternate between the three
palette modes (dark Midnight, Periwinkle→white gradient, light Sage Gray), each
band **curving into the next** rather than meeting on a flat line, with the app
shown on a lit phone frame that travels through scroll sequences. Type is the
brand's Tajawal at a wide weight range — hairline-Light display headlines down to
Black stat figures — with a single sage phrase highlighted in each headline. It
reads as one system because every value on the page comes from the token layer.

### 18.2 Colour — the three palette modes

Declared per section type in `SECTION_REGISTRY` (documentation) and hardcoded in
each component; **never an editor field** (`§7`, `§12 Q9`).

| Mode | Background | Text | Highlights | Used by (e.g.) |
|------|-----------|------|-----------|----------------|
| **Primary** (default) | Midnight `#051024` | White | Sage / Terracotta / Periwinkle | hero, stat_row, how_it_works, cta_banner, footer |
| **Secondary** | Periwinkle→white gradient | Midnight | Sage / Terracotta | feature_grid, download |
| **Tertiary** | White or Sage Gray | Midnight | Sage / Terracotta / Periwinkle | offer_list, security, card_showcase, testimonial |

**Contrast is an acceptance criterion, not polish** (`§9`). Sage, Periwinkle,
Blush and Terracotta are **background or on-Midnight-highlight colours only** —
on any light surface, text is Midnight. Measured ratios: white-on-Midnight
19.1:1, Midnight-on-Periwinkle 12.7:1, Sage-on-Midnight 10.7:1 (the approved
highlight). Sage-on-white (1.8:1) and Periwinkle-on-white (1.5:1) are forbidden
for text.

Two comp-derived surfaces sit outside the book and are flagged for sign-off:
`--color-surface-raised` (`#0b1a33`, nav glass / phone bezel / card face) and the
sage tints for the icon chips that stand in for the app icons (`§12 Q6`).

### 18.3 Typography

**Tajawal** — one family across English, Arabic and Kurdish, loaded via
`next/font/google` in `src/app/layout.tsx`. Weights map to the brand hierarchy:

- **300 Light** — display headlines
- **400 Regular** — body
- **500 Medium** — subheads, nav
- **700 Bold** — buttons, emphasis
- **900 Black** — stat figures, step numerals

Book display scale is 57pt headline, 21pt body, 24pt button. **Body line-height
is 1.5 on web** — a documented deviation from the book's 1.0 print leading, for
readability and WCAG 1.4.12 (`§9`, `§12 Q8`).

**Headlines are authored, not auto-wrapped** (`§8`). Editors type real newlines
(rendered as breaks) and mark the highlight with `[[…]]`, parsed in
`src/web/headline.ts` into a sage-on-midnight span. The parser enforces brand
rules: one contiguous span, never a partial word, never >50% of words, never
inverting the highlight/headline colours, sage-on-midnight only.

### 18.4 Layout & spatial system — the `Section` primitive

Every band is wrapped by `src/web/primitives/Section.tsx`, which owns the two
spatial rules every band shares:

- **A 1440px content column, centred**, inside a full-bleed background band.
- **A responsive page gutter** — `24px` / `48px` / `80px` (`px-6 sm:px-12
  xl:px-20`).

Vertical rhythm is a **per-section preset** (`pad`), because the comp varies it —
a stats band is tighter than a closing CTA:

| Preset | Padding (mobile / desktop) | For |
|--------|---------------------------|-----|
| `section` | 88 / 140px | standard content band |
| `hero` | asymmetric, more below | the opening band |
| `continuation` | no top padding | a band that continues the one above |
| `band` | 72 / 100px | the stats row |
| `feature` | 80 / 120px | testimonial, download |
| `cta` | 104 / 160px | the closing CTA — the most open band |
| `footerTop` / `footerBottom` | — | footer columns / legal row |

Breakpoints override Tailwind's defaults so the comp maps 1:1: `xs 640` /
`sm 720` / `md 900` / `lg 1024` (two-column collapse) / `xl 1100` (gutter widens)
/ `2xl 1180` (nav becomes a hamburger).

### 18.5 Corner-radius & the band step (comp decisions, not brand facts)

The brand book gives **no corner treatment at all**, so both of these are design
decisions flagged for sign-off (`§12 Q28`).

A four-step **radius scale**, each a nesting level, with the rule `inner = outer
− gap` so concentric curves look deliberate:

- `--radius-band: 44px` — a full-bleed section curving into its neighbour
- `--radius-card: 28px` — a card or image on a band
- `--radius-nested: 16px` — something inset inside a card
- `--radius-chip: 12px` — icon chips, tags, small controls

The **band step** (`.band-step-tab` / `.band-step-fillet` in `globals.css`) is
the tab one section pushes up into the one above, so sections **step into each
other** instead of meeting on a flat line (modelled on fib.iq at the owner's
request). Which curve — height, offset, which side is raised — is **cycled by the
section's position in the page**, not a prop, so it keeps varying correctly when
an editor reorders the stack. It is on by default and turned off for the first
band (nothing above it) and for continuation bands.

### 18.6 Signature components

- **The phone frame** (`PhoneFrame`) carries its own drawn light — a diagonal
  chassis wash, a directional chamfer rim, a shaded screen seam and buttons — so
  it reads as a solid device on both Midnight and Periwinkle (`§12 Q39`). One
  phone **travels from the hero into the device showcase** as a single
  fixed-position element (`§12 Q27`).
- **The two cards** (`CardShowcase` / `CardDuo`) are real artwork — a blue
  virtual card and a navy physical one — fanned over each other, tilting under
  the mouse and turning over on click, with a depth-exchange when you switch
  between them (`§12 Q42`). ⚠️ The card artwork is AI-generated and currently
  contradicts the brand book (`.com` domain, Lebanon number, Visa mark) — needs
  real artwork before launch (`§12 Q43`).
- **The store buttons** (`StoreButtons`) are fixed (Apple / Google name
  themselves), drawn as SVG stand-ins — the real badge artwork is still needed
  (`§12 Q38`).
- **The logo** follows the book's clearspace rule (`X = ⅓ wordmark width`,
  bottom-left) and approved pairings only (white-on-Midnight, Midnight-on-
  Periwinkle, Sage-on-Sage-Gray, white-on-Sage).

### 18.7 Motion

- **CSS transitions by default**; Framer Motion (`motion@12`, imported as
  `motion/react`) only for the sealed heavy-design pieces — one component,
  `DeviceScrollSequence` (`§12 Q23`).
- Easing is a token: `--ease-way: cubic-bezier(0.2, 0.8, 0.2, 1)`.
- **Every animation has a `prefers-reduced-motion: reduce` path** that renders
  the final state immediately — an acceptance criterion, not a nicety (`§9`,
  `§11.5`). The testimonial rotator, for instance, never starts its timer under
  reduced motion and always renders a Pause control (WCAG 2.2.2).

### 18.8 The pages, as composed today

Sections, order and visibility all come from the CMS JSON — nothing below the nav
is hand-composed in `page.tsx` (`§12 Q35`). The nav is site-wide chrome rendered
above `<main>`; the footer is a real section pulled out of the ordered stack and
placed below `<main>` as a `<footer>` landmark.

- **`/` (home)** — hero → device_showcase → feature_grid → card_showcase →
  stat_row → how_it_works → security → testimonial → faq → cta_banner → download
  → newsroom → footer. (The JSON also carries a few hidden/extra rows editors can
  switch on.)
- **`/offers`** — offer_list → feature_grid → testimonial. Every offer is a
  placeholder pending compliance sign-off (`§12 Q30`).
- **`/view-card-details`** — a single card_showcase band.

### 18.9 Accessibility & performance floor

`§9` is a requirement: one `<h1>` per page with no skipped heading levels, a
visible focus ring on every interactive element (never bare `outline: none`), a
real `<label>` and accessible error on the lead form, semantic landmarks, and
Lighthouse performance **and** accessibility ≥ 90 on mobile. The site is static
and stays that way — no client-side data fetching, no carousel libraries, no web
fonts beyond Tajawal's used weights.

### 18.10 Language & direction (today)

`<html lang="en" dir="ltr">` is **hardcoded** until `§12 Q2` is answered. The
brand mandates English, Arabic and Kurdish (two of three RTL); locale routing,
`dir="rtl"` mirroring and a language switcher are deliberately not built yet
because they change every URL. `pages.locale` exists in the schema from day one
so the retrofit is cheap.

---

## 19. The Makefile

A thin convenience wrapper over the npm scripts (`CLAUDE.md §10`) — **never the
source of truth for how the project builds**. Its real value is `make up`: it
starts the dev server in the background and **waits until it actually answers on
the port** before returning, so scripts and humans get a server that is genuinely
ready, not merely spawned.

### 19.1 Targets

| Target | What it does |
|--------|--------------|
| `make help` | (default) Lists targets, self-generated from the `## …` comments. |
| `make up` | Start the dev server **in the background**, wait until it answers on `$(URL)`. |
| `make down` | Stop the dev server and its whole process group. |
| `make restart` | `down` then `up`. |
| `make status` | Report whether a server we started is up. |
| `make logs` | `tail -f` the dev log. |
| `make dev` | Run the dev server in the **foreground** (Ctrl-C to quit). |
| `make check` | `typecheck lint build` — everything CI would run; must pass before deploy. |
| `make typecheck` / `lint` / `build` | The individual npm scripts. |
| `make install` | `npm install` (via the `node_modules` target). |
| `make clean` | Stop the server, remove `.next` and `.run` (keeps `node_modules`). |
| `make reset` | `clean`, then wipe `node_modules` and reinstall. |

Port defaults to `3000`; override with `make up PORT=4000`.

### 19.2 The rules that make it robust

The interesting part of the Makefile is the guards around background process
management — each exists because of a specific failure it prevents:

- **`RUNNING` is one braced shell test.** `{ test -f $(PID_FILE) && kill -0 … ; }`
  — the braces bind the `!` (when negated) to the whole test. Without them,
  `! test -f F && kill -0 …` binds `!` to the first command only, so a missing
  PID file still runs the `kill`. And it is *inlined*, not a target, because a
  failing sub-make prints its own noise and each recipe line is a separate shell
  (so `exit` in one line can't stop the next) — anything branching on it must
  live in **one continued shell block**.
- **`PORT_BUSY` checks the port with pure bash** (`/dev/tcp`, no `ss`/`lsof`).
  Without it, `up` could report "ready" against a *stranger's* server on that
  port while our own process dies of `EADDRINUSE`.
- **`up` is idempotent and honest.** If a server we started is already running it
  says so and exits 0; if the port is taken by something else it refuses and
  tells you how to pick another; on boot it polls `curl` for up to `BOOT_WAIT`
  (90s), and if the process dies during startup it prints the **last 25 log
  lines** and fails instead of hanging.
- **`up` uses `setsid` to make a new process group**, writing the group leader's
  PID to `$(PID_FILE)`. That is what lets **`down` kill the whole tree**
  (`kill -TERM -$$pid`, the negative pid targeting the group), escalating to
  `KILL` after 15s if it will not stop — so no orphaned `next dev` child is left
  holding the port.
- **`node_modules` is a real dependency target** (`node_modules: package.json
  package-lock.json`), so `install` re-runs only when the manifests change, and
  every build/check target depends on it — you can't typecheck against stale or
  missing deps.
- **`SHELL := /bin/bash`** is set explicitly, because the guards rely on bash
  features (`/dev/tcp`, `setsid`, process-group signalling) that `sh` may not
  provide.

### 19.3 The code

```makefile
# Way — project tasks.
#
# `make up` starts the dev server in the background and waits until it actually
# answers on the port; `make down` stops it and its children. Everything else
# here is a thin wrapper over the npm scripts in CLAUDE.md §10 — the Makefile
# is a convenience, never the source of truth for how the project builds.
#
# Override the port with:  make up PORT=4000

SHELL := /bin/bash
.DEFAULT_GOAL := help

PORT      ?= 3000
RUN_DIR   := .run
PID_FILE  := $(RUN_DIR)/dev.pid
LOG_FILE  := $(RUN_DIR)/dev.log
URL       := http://localhost:$(PORT)
BOOT_WAIT := 90

# Shell test for "a dev server we started is still alive". Inlined rather than
# made a target: a failing sub-make prints its own error noise, and every
# recipe line is a separate shell, so `exit` in one line cannot stop the next.
# Anything that branches on this has to live in ONE continued shell block.
#
# The braces matter. Without them `! test -f F && kill -0 ...` binds the `!` to
# the first command only, so a missing PID file still runs the `cat`.
RUNNING = { test -f $(PID_FILE) && kill -0 $$(cat $(PID_FILE)) 2>/dev/null; }

# True when *anything* is listening on the port. Pure bash, no ss/lsof needed.
# Without this check `up` can report ready against a stranger's server while
# our own dev process is dying of EADDRINUSE.
PORT_BUSY = (exec 3<>/dev/tcp/127.0.0.1/$(PORT)) 2>/dev/null

.PHONY: help up down restart status logs dev install build check typecheck lint clean reset

## ── Running ──────────────────────────────────────────────────────────────

help: ## Show this help
	@echo "Way — available targets:"
	@echo
	@grep -hE '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) \
		| awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'
	@echo
	@echo "  Port defaults to $(PORT); override with 'make up PORT=4000'."

up: node_modules ## Start the dev server in the background
	@mkdir -p $(RUN_DIR); \
	if $(RUNNING); then \
		echo "Already running (pid $$(cat $(PID_FILE))) on $(URL)"; \
		exit 0; \
	fi; \
	rm -f $(PID_FILE); \
	if $(PORT_BUSY); then \
		echo "Port $(PORT) is already in use by a process we did not start."; \
		echo "Free it, or pick another:  make up PORT=3001"; \
		exit 1; \
	fi; \
	echo "Starting dev server on port $(PORT)…"; \
	setsid bash -c 'echo $$$$ > $(PID_FILE); exec npm run dev -- --port $(PORT)' \
		> $(LOG_FILE) 2>&1 < /dev/null & \
	for i in $$(seq 1 $(BOOT_WAIT)); do \
		if [ -f $(PID_FILE) ] && ! kill -0 $$(cat $(PID_FILE)) 2>/dev/null; then \
			echo "Dev server exited during startup:"; echo; \
			tail -n 25 $(LOG_FILE); rm -f $(PID_FILE); exit 1; \
		fi; \
		if curl -sfo /dev/null $(URL); then \
			echo "Ready on $(URL)  (pid $$(cat $(PID_FILE)), logs: make logs)"; \
			exit 0; \
		fi; \
		sleep 1; \
	done; \
	echo "Did not answer on $(URL) within $(BOOT_WAIT)s. Last output:"; echo; \
	tail -n 25 $(LOG_FILE); exit 1

down: ## Stop the dev server
	@if ! $(RUNNING); then \
		echo "Not running."; rm -f $(PID_FILE); exit 0; \
	fi; \
	pid=$$(cat $(PID_FILE)); \
	echo "Stopping dev server (pid $$pid)…"; \
	kill -TERM -$$pid 2>/dev/null || kill -TERM $$pid 2>/dev/null || true; \
	for i in $$(seq 1 15); do \
		kill -0 $$pid 2>/dev/null || break; \
		sleep 1; \
	done; \
	if kill -0 $$pid 2>/dev/null; then \
		echo "Still up after 15s — sending KILL."; \
		kill -KILL -$$pid 2>/dev/null || kill -KILL $$pid 2>/dev/null || true; \
	fi; \
	rm -f $(PID_FILE); \
	echo "Stopped."

restart: ## Restart the dev server
	@$(MAKE) --no-print-directory down
	@$(MAKE) --no-print-directory up

status: ## Report whether the dev server is up
	@if $(RUNNING); then \
		echo "Running — pid $$(cat $(PID_FILE)), $(URL)"; \
	else \
		echo "Stopped."; \
	fi

logs: ## Follow the dev server log
	@test -f $(LOG_FILE) || { echo "No log yet — run 'make up' first."; exit 1; }
	@tail -f $(LOG_FILE)

dev: node_modules ## Run the dev server in the foreground (Ctrl-C to quit)
	@npm run dev -- --port $(PORT)

## ── Checks & build ───────────────────────────────────────────────────────

check: typecheck lint build ## Run everything CI would (must pass before deploy)
	@echo "All checks passed."

typecheck: node_modules ## tsc --noEmit
	@npm run typecheck

lint: node_modules ## eslint
	@npm run lint

build: node_modules ## Production build
	@npm run build

install: node_modules ## Install dependencies

node_modules: package.json package-lock.json
	@echo "Installing dependencies…"
	@npm install
	@touch node_modules

## ── Housekeeping ─────────────────────────────────────────────────────────

clean: ## Remove build output and run state (keeps node_modules)
	@$(MAKE) --no-print-directory down
	@rm -rf .next $(RUN_DIR)
	@echo "Cleaned .next and $(RUN_DIR)."

reset: clean ## Clean, then reinstall dependencies from scratch
	@rm -rf node_modules
	@$(MAKE) --no-print-directory install
```
