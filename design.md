# Claude-ON CMS — Design & System Documentation

The CMS is the thin editing layer that lets non-technical staff change the
Claude-ON learning site's copy, images and page structure without touching
code. This document describes what it does, how it is built, why each decision
was made — and exactly how the CMS relates to the public site.

It is written against the code in `src/cms/`, `src/shared/`, `src/web/`,
`src/pages/admin/` and `scripts/cms-api.mjs`. The architecture follows the
full specification in `CMS-REBUILD-SPEC.md` (accounts, roles, the approval
queue, the audit log, row properties), adapted for this repo's stack (Vite +
React SPA rather than Next.js — the adaptations are listed in §14, the
decision log).

---

## 1. What the CMS is (and is not)

**Content model:** `pages → ordered sections`. A page is a list of sections; a
section's `type` maps **1:1** to a React component. Every band the CMS owns —
hero, tables, galleries, callouts, the nav, the footer — is a section row.

**The operations.** Editors get exactly these verbs, and nothing else:

1. **Add** a section (it arrives at the bottom, hidden, with example words)
2. **Remove** a section (steered toward *hide* instead)
3. **Reorder** sections
4. **Change text**
5. **Change a picture** (or a video — MP4/WEBM; `.mov` is refused with a sentence)
6. **Recolour a band / switch its entrance animation** — the two row
   properties, safe by construction

Plus page lifecycle (create / rename / publish / delete). Editors are **real
accounts with roles** (§8), and edits that would change what the public can
see go into an **approval queue** (§9) instead of going live. There is **no**
rich-text builder, drag-and-drop designer, or versioning beyond git. Layout,
type, motion and breakpoints are owned by the design code and are not
reachable from the editor. A request that needs another operation stops and
asks.

**Row properties vs. content fields.** *Where a block sits and how it behaves*
(visible, background, reveal, order) lives on the section ROW, defined once
for all types; *what it says* lives in `content`, defined per type. And
**defaults are stored as absence**: if "on" is the default, `true` is never
written to disk — a row toggled off and back on is byte-identical to one saved
before the toggle existed, which is what removes migrations.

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
| `/claude-code/models/<m>`, `/login`, `/profile` | **Art-directed code** — three long model profiles no block covers, and the two auth screens, which are app rather than content | bespoke pages in `src/pages/` |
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
content/pending/<id>.json   The approval queue — one file per pending change.
content/users.json          Accounts + password hashes. GITIGNORED.
content/activity/<day>.txt  Append-only audit log, one file per day. GITIGNORED.
```

Page and shared content is versioned in git: diffable, restorable, no server
to back up. The users file and the activity log are deliberately not — one
holds password hashes, the other records the site being *operated* and grows
on every click.

The filesystem discipline lives in `src/cms/files.ts` (atomic temp-then-rename
writes, `readJson` answering null for missing and invalid alike, ONE global
write lock shared by the store, the queue and the accounts, `O_APPEND` for the
log, and `canonicalJson` — keys sorted all the way down, so the queue's
"is this stale?" comparison can never be defeated by key order).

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
- **Sort-order ties break by renumbering**: two rows sharing a `sort_order`
  (only a hand-edited file can do that) would make a swap a permanent no-op —
  the arrow works once and then never again — so the whole list renumbers by
  tens first (tested).
- **Unlocked primitives for the queue only**: the write lock is not reentrant,
  and approving a change writes the content file and deletes the queue file as
  ONE indivisible step — so the queue takes the lock once and uses
  `unlockedReadPage`/`unlockedWritePage` inside it. Nothing else may.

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
immediately, and the block library previews a type by rendering its starter
with the real component. `anchor` mirrors the `id=` its component renders — a test
reads the component source and fails if the mirror drifts.

---

## 8. Identity — accounts, sessions and roles

### 8.1 Accounts (`src/cms/users.ts`)

Real people, because identity is load-bearing: every pending change carries an
author, every audit line a name, and approving your own work is refused.
Passwords are `scrypt` (`scrypt$N$r$p$salt$key`, all parameters carried in the
hash so raising them later invalidates nobody), compared constant-time; a
missing username still verifies a decoy hash so it takes the same time as a
wrong password. Minimum length 10, no character rules. **Accounts are
deactivated, never deleted** — deleting frees the username and makes the audit
log ambiguous forever — and `active` is stored as absence.

`content/users.json` is gitignored, so a fresh clone has no accounts. That is
what the **bootstrap owner** is for: `ADMIN_PASSWORD` in the environment is a
real Super User (username `owner`, or `ADMIN_USERNAME`); no stored account may
take that name; and with no `ADMIN_PASSWORD` set the editor is **OFF, not
open** — the first check in the auth module.

### 8.2 Sessions (`src/cms/auth.ts`)

A signed, httpOnly cookie naming **who** is signed in:
`userId.expiry.HMAC(key, userId.expiry.userPasswordHash)`, key derived from
`ADMIN_PASSWORD`. Three properties fall out, each one line: changing the owner
password signs everyone out; changing one person's password (or deactivating
them) ends *their* sessions at the next request with no session list to keep;
and `currentActor` re-reads the account every call, so a leaver stops working
on their next request, not at their next sign-in. The token splits from the
right; comparison is constant-time.

### 8.3 Roles (`src/cms/roles.ts` — browser-safe, no node imports)

A person holds a **set** of roles:

| Role | Holds |
|---|---|
| **Super User** | everything, including deciding their own submissions |
| **Authorizer** | reads pages, decides the queue |
| **Editor** | writes, uploads, sends changes to Review |
| **Viewer** | sees everything, changes nothing |
| **Manager** | manages accounts + watches the queue, **never opens a page** |

Capabilities: `view_content`, `edit_content` (deliberately coarse), `upload_media`,
`review` (decides), `view_queue` (sees), `manage_users`, `view_activity`. Rules are
stated once here — `canApprove(actor, change)` (review AND not-your-own unless
Super), `landingFor` (null for a role-less account → a plain panel, not a
redirect loop), `visibleScreens` (the ONE chrome-offer rule), and
`saveOutcomeSentence` (the dashboard's per-role answer to "what happens when I
save?"). The chrome offers; the server enforces — every route re-checks.

---

## 9. The approval queue — `src/cms/pending.ts`

A change is a `before`, an `after` and an author, for exactly one addressable
thing: a **section** row (the WHOLE row — words, picture, colour, visibility —
so one reviewable change, minus its position), a page's **order**, a **page**'s
meta + page-level settings, or a **shared** block. `before` is what was live
when the editor started, and it is the whole reason this is safe.

- **One record per thing, not per edit** — the filename derives from the
  target, six saves leave one change, and the baseline is kept from the first
  save. Editing a *rejected* change starts again from live. An edit back to
  what is live **deletes the record** — an empty diff is not honest.
- **Statuses**: `draft` (private to its author) → `submitted` (locked even to
  the author; withdraw first) → approved (applied, file deleted; git and the
  log keep history) or `rejected` (sent back with a reason).
- **The queue guards what the public can see, and nothing else** — one
  predicate per target kind, never inlined into a route. Consequences, all
  deliberate: an unpublished page is a private workspace submitted as ONE
  "publish this" change; a hidden block on a live page edits freely, and the
  change that un-hides it carries its content past the reviewer; adding never
  queues (new blocks are born hidden); deleting or rewording a visible block
  on a live page always queues.
- **Locking**: a thing with an unapproved change is locked to everyone but its
  author — including a Super User, who unlocks it by approving, sending back
  or discarding. Reorder arrows disable only when the order is locked to
  *somebody else* (disabling on any pending order kills them for their own
  author).
- **Approval under ONE lock**: not-found → wrong-status → own-work → gone →
  **stale** → apply → delete. A stale change is REFUSED, never re-applied —
  applying anyway would silently destroy whoever moved live in the meantime.
- **The choke point** (`applyOrStage` in `scripts/cms-api.mjs`): every write
  asks (1) may this person do this at all, and (2) does it go live or into the
  queue. `apply` is only ever called on the direct path, and this is the one
  place content edits reach the audit log. Every save answers with its `mode`
  — the save bar says "Saved — it's on the site" or "Saved to your draft" —
  and an editor's next edit loads their working copy, never live.

Super Users stage like everyone (the audit trail is the point) and self-approve
with one click in Review.

## 10. The audit log — `src/cms/activity.ts`

The queue answers "what is waiting"; approving deletes the record, so this is
the CMS's memory: one JSON line per event, appended (`O_APPEND`, no lock) to a
file named for the day, never updated or deleted, gitignored. Verbs are coarse
(`content_live`, `content_queued`, `change_approved`, `user_added`,
`signed_in`, …) grouped into kinds; sign-ins live in their own tab because
arriving is not an edit; failed sign-ins carry the username tried and never
the password; `record()` swallows every error — a full disk must never turn a
successful save into a failed one. Reading it is its own capability.

## 11. The reviewer's diff — `src/cms/diff.ts`

Flatten both blobs to leaves and report only the leaves that differ, with a
readable path (`cards[1].title`). No move detection, no per-word highlighting,
arrays by index — honest about what the file now says. Pure, browser-safe,
tested directly. The Review screen renders it as *Now live → Would become*.

---

## 12. The admin UI — "Studio"

The gate (`src/cms/ui/AdminLayout.tsx`) wraps everything under `/admin`, so a
screen added later is guarded without remembering to check. Three states: no
password set → "the editor is switched off", with the fix; signed out → the
sign-in card (errors return as state, shown next to the field); signed in →
glass top bar + sidebar + working area. `noindex` on every screen. Its own
light/dark/system theme, scoped to `.cms` tokens — a site restyle never
reaches the editor.

The rail lists pages **in the shape the site has**: a child indented under the
page it answers beneath, the front page first, the rest alphabetical. Store
order (biggest first) answered a question nobody asks of a menu. Past nine
pages a filter appears; filtering flattens the tree on purpose, because a match
whose parent does not match would otherwise be indented under a heading that is
not on screen. "View the site" is pinned below the scroll, not at the end of
it.

**Scrolling belongs to whoever owns the pane.** Lenis drives the *site*, and it
drives the whole document — so on a shell built out of scrolling panes a wheel
over a pane moved the page behind it, and every live-preview document booted
its own rAF loop. `SmoothScroll` (in `src/App.tsx`) leaves `/admin/**` and
`/preview` to the browser. Every pane that scrolls then says so: `cms-scroll`
for a thin self-coloured bar, `overscroll-contain` so it stops at its own end,
and a scroll-lock while the full-screen preview dialog is open, since the top
layer does not hold the document still by itself.

**The measure is the work's**, not a document's: these screens are a list beside
a rail, and a 64rem column left a third of a laptop empty while the list inside
it was still truncating its own words. `max-w-[102rem]`, rails at 20rem.

**Dashboard** — personalised by capability at the top: "N changes are waiting
for your decision" for a reviewer, "you have N unapproved changes" for an
editor, then the per-role answer to *"what happens when I save?"* — a single
sentence that is right for one role and wrong for another is worse than none.
Below, the shared facts: page count, total blocks, **hidden blocks** (the
health check), the pages table, a card for each site-wide block. The sidebar
badge follows the same rule — a reviewer sees the actionable count, an editor
their own unapproved work.

**Review** (`/admin/review`) — "waiting for a decision" first (a reviewer's
own submissions greyed with a reason rather than hidden), then your drafts and
sent-back work, then other people's drafts shown as locks (contents private).
Each card carries the leaf diff and exactly the decisions this person may
take. **People** — accounts, roles as toggling chips, switch off / back on,
password resets, and the built-in owner shown as a fact. **Activity** — the
day-grouped feed with a kinds filter and "earlier days" walking backwards.
**Profile** — who you are (read-only facts naming who to ask) and your own
password.

**Page editor** (`/admin/<slug>`) — the page's CONTENTS on the left (position
numbers `01, 02…`, **the section's own words** quoted via `sectionExcerpt`
leading each row — fifteen rows labelled "Card grid" are indistinguishable to
someone who thinks in headlines — then the type's friendly label and its
chips beneath; the type's one-line description only when the row has no words
of its own to show; ↑ ↓ / hide / edit per row); and the page ITSELF on the
right — a sticky, self-scrolling rail (publish switch, name, description,
address, delete zone — whose confirmation says that links pointing at a
deleted page cannot be found for you).

The add menu is **not** on this screen. It used to sit below the list, which
made the commonest screen in the editor four times taller than the page it was
editing and put thirty live preview frames between an editor and the bottom of
their own running order. "Add a block" now goes to the block library carrying
the page with it (`/admin/blocks?to=<slug>`), where the target is pinned, the
way back is on screen, and a floating bar counts what has landed.

**Block library** (`/admin/blocks`) — every type, shelved by category and
searchable, each shown by its real component. Reached two ways: browsing from
the rail, or on an errand from a page. On an errand the heading names the page,
the target is a fixed chip rather than a dropdown someone can change by
accident, and `change` drops back to plain browsing.

**"Showing" but "Not appearing".** The editor runs the *same validator the
site runs*; a visible row that fails validation gets a "Not appearing" chip
and a sentence telling the editor how to bring it back. The public-side
rescue is silent by design — the editor is exactly where it must not be.
Hidden rows tint warm (colour **and** the word "Hidden", never colour alone;
not dimmed — dimming pushes muted text below its contrast floor).

**Section editor** (`/admin/<slug>/<id>`) — you edit your WORKING COPY (your
own unapproved version when you have one, so a second edit builds on the
first): the words on the left, and a sticky rail (right): the "This block"
facts, then each row property as a **card of its own** — Showing, Background
(swatches over the theme tokens, unreadable text unreachable by construction),
Entrance — because switches are a different kind of decision from writing;
then the schema "Settings" and the delete zone. The save bar is sticky, carries
the dirty indicator (`aria-live`), says how the save landed ("Saved — it's on
the site" / "Saved to your draft"), and grows "Send to Review" / "Withdraw" /
the full-screen **Preview** dialog / "View the page". Locked rows and viewer
accounts get read-only fields; controls are left OUT for viewers, not drawn
dead.

**One preview, not two.** A frame used to sit above the form redrawing as you
typed, *while* the save bar also offered the full-screen one — the same picture
twice, and the small copy was the one that could not be judged: a band read at
a third of its size answers "is a hero there", not "does this hero look right".
The inline frame is gone. The form starts at its first field; **Preview** opens
the band properly (`<dialog>` + `showModal()` — focus trap, Esc and inert
background from the browser; no keyboard shortcut on purpose: the obvious one
is ⌘P, and ⌘P prints); **View the page** opens the band in its real company,
anchored to it, which is the one thing no frame can show. A type that cannot be
framed at all still owes the reason: `PreviewDialog` renders the sentence where
the button would be, rather than nothing.

With the frame gone the working column would stretch a lone textarea across a
whole wide monitor, so both edit screens cap and centre at `88rem` — the rail
stays beside the form rather than marooned across a gutter. The page editor
keeps the full `102rem`: it is a list, and a list wants width.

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

## 13. Live previews

Editors preview sections by **rendering them for real** — an abstract sketch
drifts the moment anyone restyles anything; a real preview cannot.

The block library's cards and the full-screen dialog load `/preview` in an
`<iframe>` at a fixed **1280px logical width**, scaled down by a measured
factor — a small photograph of the real band with desktop proportions, not a
phone-width version, which is a different design. A frame, because sections own
fixed-position motion and a WebGL canvas that would otherwise drive the
editor's own document — and because inside one, a section meets the same
root layout, fonts and tokens the public site gives it.

The frame contract (`LivePreview` ↔ `PreviewPage`):

- **The frame asks; the editor answers the frame that asked.** An iframe can
  finish loading before React attaches `onLoad`, and `load` fires when scripts
  have run, not when the listener exists — so the first post can vanish.
  Waiting to be asked cannot race. Redraws debounce ~120ms so a heavy band
  never repaints on every keystroke, stealing the main thread from the field
  being typed into.
- Content travels by `postMessage`, **origin-checked both ways**, and carries
  the row properties too, so the preview paints the chosen background.
- **The height is a viewport, not a crop.** A frame 260px tall renders the
  band on a 1280×260 screen, and a hero that says `min-h-screen` obediently
  became a letterbox with its type crushed into it — a picture of the preview,
  not of the page. Frames default to `FRAME_HEIGHT` (720): an ordinary desktop
  window, the shape every band was designed against.
- Height, two modes: a library card passes that fixed height and the box is
  sized by `aspect-ratio` — resolved during the first layout, before any
  JavaScript, so cards never shove each other down the page as frames load.
  The dialog **follows** the section's real height, reported back by the frame,
  with a ±8px deadband to ignore ResizeObserver chatter; there the fixed height
  is only the opening guess, so a short band shrinks to itself while a
  full-height one keeps the window it was handed.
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
(`ecosystem_map`) set `noLivePreview`; the dialog then puts the reason in the
save bar in place of its own button, and "View the page" beside it is the real
answer. The nav shows no preview at all: it floats over whatever page it is on;
alone it is a strip of links over an empty box.

---

## 14. Testing — `npm test`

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
- store: atomicity, the write lock (overlapping saves both land), concurrent
  same-slug creation, id uniqueness after moves, the sort-order tie-break,
  absence-storage of every default-on switch, path traversal, `home` is
  undeletable;
- **the queue**: six saves leave one record with the first baseline, an edit
  back to live deletes the record, a rejected change re-baselines, locking
  (including submitted-locked-to-its-author and the Super-User discard),
  **stale approval refused**, own-work refused for a both-roles holder and
  allowed for a Super User, order approval renumbers, deletion approval
  removes, every publicity predicate, the three queue counts, and staging on
  a fresh clone with no pending directory;
- **capabilities**: every role × every capability, `canApprove` for the
  both-roles case, `landingFor(null-roles) === null`, the chrome offer rule;
- **accounts**: scrypt round-trips with parameters in the hash, marker hashes
  never verify, the decoy answers false, owner-name refusal,
  deactivate-not-delete stored as absence;
- **sessions**: round-trip, tamper, one person's password change ends their
  sessions and nobody else's, a deactivated account dies on its next request,
  off-not-open;
- **the diff**: leaves, paths, arrays by index;
- **the audit log**: records, walks days backwards, filters kinds, and a
  failure to record never propagates;
- **every editor screen name is reserved** — read from the real router, so a
  page that could never be opened fails in CI instead of in front of an
  editor.

---

## 15. Bugs the spec warned about, and where they stand here

| Spec §16 | Status |
|----------|--------|
| 1. React keys collide on placeholder content | Components key by position; validator test pins six identical items surviving |
| 2. Validator silently drops half-filled items | Said in field help ("a link needs both its words and a destination"); the pair-dropping is tested |
| 4. Nav marker reads scroll position during smooth scroll | A click **commits** its destination and holds measurement ~1.6s until the page arrives; wheel/touch cancels the hold (`src/web/sections/Nav.tsx`) |
| 9. "Showing" but not rendering | Surfaced as "Not appearing" in both the page list and the edit screen |

| Spec §19 (rebuild) | Status |
|----------|--------|
| Two overlapping read-modify-writes | One global write lock in `files.ts` |
| Approvals all read as conflicts | Canonical JSON before every comparison |
| Reorder arrow works once then stops | Tie-break renumber, tested |
| A page saves and can never be opened | Reserved slugs read from the real router, tested |
| Approving destroys someone's edit | Stale is refused, never re-applied, tested |
| A second editor's work vanishes | One record per target, locked to its author |
| Reorder arrows dead for their own author | Disabled only when locked to someone else |
| A leaver keeps editing all day | The account is re-read on every request |
| Preview shows the wrong copy until you open it | The frame asks; the editor answers |
| The preview is a grey box | Readiness comes from the frame's ask, not `onLoad` |

(3, 5, 6, 7 of the portable spec concern patterns this site does not currently
use; 8 — the 375px sweep — is a site-wide visual check outside the CMS.)

---

## 16. The editor runbook — hand this to the staff

- **Signing in.** Open `/admin`, type your account name and password (the
  built-in account is “owner” with the password a developer set). If it says
  the editor is switched off, the dev server isn't running or the password
  isn't set — ask a developer.
- **What happens when you save.** On an unpublished page, or a hidden block,
  saving lands immediately. Anywhere the public could see the change, saving
  makes a **draft** — the site keeps its current words, and you send the draft
  to **Review** when it's ready. The save bar tells you which happened, every
  time.
- **Review.** A reviewer approves (it goes live), or sends it back with a
  reason (fix it and it becomes a fresh draft). While your change waits,
  that block is locked — withdraw it to keep editing. You can't approve your
  own work unless you're a Super User.
- **Locks.** “Locked by <name>” means they have an unapproved change on that
  thing. It unlocks when their change is decided or discarded.
- **Recolouring a band.** Every background choice keeps the words readable in
  both themes — pick freely. “Entrance: Still” shows a block fully drawn with
  no scroll-in animation.
- **The dashboard.** Three numbers: pages, blocks, and blocks *hidden*. Hidden
  means kept but not showing — if that number isn't what you expect, look
  before you edit.
- **Opening a page.** The list on the left is the page, top to bottom, in
  order. Each row quotes its own words so you can find the block you mean.
- **The things you can do to a block:** change its words, change its
  pictures, move it up or down, hide it. Hiding deletes nothing.
- **Adding a block.** Press "Add a block". Every block is shown as it will
  really look; the page you came from is named at the top and is where the one
  you pick goes. It arrives at the bottom, hidden, with example words. Make it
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
- **What you cannot change, and who to ask:** colours, layout, animation,
  anything inside a "Fixed layout" block, and the Claude Code learning pages
  — those are built by hand.
- **When your change goes live:** saving updates the site running next to the
  editor immediately. The public site updates when a developer commits and
  deploys the content.

---

## 17. Decision log

| # | Decision | Status | Detail / what changes if wrong |
|---|----------|--------|-------------------------------|
| 1 | **Vite SPA, not Next.js.** The spec is written for server components + server actions; this site is an existing Vite SPA. Server actions → a dev-server middleware; server-rendered reads → a build-time virtual module; route-level code splitting for `/preview` → one SPA bundle (chunks shared anyway). | Deviation, deliberate | Moving to Next would restore per-route splitting and real server writes; the store/validators/schemas move unchanged. |
| 2 | **Production writes** = spec §11 option C-by-hand: edit locally on the dev server, commit, deploy. | Assumed | If editors must edit *on* production, point `store.ts` at Postgres/a git API — one module. |
| 3 | ~~**Bespoke pages stay bespoke.**~~ **Reversed.** The curriculum's own sealed section types now exist (`lesson_path`, `install_steps`, `model_matrix`, `progress_marker`), which was the condition this row set. `/claude-code`, its ten lessons, `/init`, `/models` and `/claude-design` are ordinary CMS pages and the React components that used to answer at those addresses are deleted. Only the three per-model profiles stay code-owned. | Decided | A page an editor can see in the rail but cannot change on the site is worse than either option; the routes now match the data. |
| 4 | **Drafts never ship.** The public bundle carries published pages / visible sections only (the virtual module prunes). Previously the whole `content/` tree was bundled. | Fixed | — |
| 5 | **Icons**: the editor uses `lucide-react`, which the site already ships — the spec's "no icon package" rule exists to avoid *new* dependencies, and hand-drawn SVGs would duplicate an existing one. | Deviation, justified | — |
| 6 | **`image` field kind** binds the `src` string, with alt text as a sibling typed field (see `idea_board`). The spec packages `{src, alt}` as one field; the behaviour (picker, alt never generated, empty alt valid) is identical — only the packaging differs, and repackaging would churn stored content shapes. | Deviation, cosmetic | — |
| 7 | **`/preview` is public but inert**: an SPA cannot 404 server-side; the route renders a blank page and only accepts same-origin messages, so nothing leaks. | Deviation, harmless | — |
| 8 | **Saves reload open tabs in dev** (the content module rebuild triggers a full reload). The site next door shows the saved words instantly; an admin screen mid-edit comes back on the saved state. | Accepted | — |
| 9 | The **Blocks library** (`/admin/blocks`) is a fifth screen beyond the spec — a browsable, searchable kit of every block, added before this rebuild. Kept; its slug joined the reserved list (it was shadowing `/admin/blocks` vs `/admin/<slug>`). | Kept | — |
| 10 | The old **Notion mirror** (`generated.json`, `DynamicPage`, the bespoke sub-pages' data) remains for the routes the CMS does not own. `npm run sync` stays retired; `npm run import-content` re-imports the snapshot for CMS-owned pages only. | Status quo | — |
| 11 | **LDAP / Active Directory sign-in** (spec §8.5) not built — the spec marks it optional and no directory exists here. Local accounts + the bootstrap owner cover the need. | Skipped, offered | The spec's rules (local-first, four outcomes, empty-bind refusal) are the recipe if it's ever wanted. |
| 12 | **Internationalisation** (spec §12) not built — the spec's own working agreement gates a second language behind an explicit yes, it changes every URL, and this site has one language. | Needs a yes | The store's signatures would all gain a required locale — the spec says to do it last, when signatures stop moving. |
| 13 | **The `stack` switch** (spec §3.1) has no equivalent behaviour on this site (no scroll-stacking design), so the row property was not invented for it. `background` and `reveal` are real. | Skipped | — |
| 14 | **Per-page nav diff** (spec §12) not built — every CMS page is a top-level page sharing one correct bar today. | Needs a yes | The diff model (`{add, hide}` matching on href) is specced if wanted. |
| 15 | **Zero-JS preview stills** (spec §11.2) are Next-specific (server-rendered markup to strip). The SPA's block library keeps lazy, never-released iframes; the measured pain point (per-frame framework boot ×29) is much smaller here since all frames share one cached bundle — and the library is now the only screen that opens many at once. | Adapted | If the library ever feels heavy, pre-rendered screenshots with an iframe fallback are the path. |
| 16 | **Deleting a published page is refused** ("take it off the site first — that change goes through Review") rather than inventing a fifth queue target for deletions. | Decided | — |
| 17 | **Super Users stage like everyone** and self-approve with one click — the audit trail is the point; a bypass would erase it. | Decided | — |
| 18 | **Display preferences** (spec §10.2's chrome-position cookie) reduced to the existing theme toggle — this editor has one chrome layout. | Reduced | — |

---

## 18. The Makefile

A thin convenience wrapper over the npm scripts — never the source of truth
for how the project builds. `make up` starts the dev server in the background
and waits until it genuinely answers (refusing a port a stranger holds);
`make down` kills the whole process group so no vite child is orphaned;
`make check` = typecheck + lint + test + build. State lives per-port in
`.run/dev-<port>.pid`.
