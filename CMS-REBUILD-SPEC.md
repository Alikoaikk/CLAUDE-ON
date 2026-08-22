# Building a CMS like Way's — complete specification

This document describes, from first principles, how the **Way** CMS is designed and built,
in enough detail that another engineer (or AI) can reproduce an equivalent system from
scratch without seeing the original source.

It is written as a *specification*, not a tour. Everything here is a rule that shipped, plus
the reason it exists — the reasons matter more than the code, because most of these
decisions were made after a simpler version failed in a specific way.

---

## 0. One-paragraph summary

A marketing website with a built-in editor. Content is **pages → ordered sections**; each
section's `type` maps 1:1 to a React component and 1:1 to a field schema. The public site
renders validated sections; the editor draws its forms from the schema, so **no
per-section-type form code exists anywhere**. Storage is one JSON file per page. Editors are
real accounts with roles; edits that would change what the public can see go into an
**approval queue** instead of going live. Everything is server-rendered; the editor ships
almost no JavaScript.

---

## 1. Non-negotiable principles

These are the load-bearing ideas. Everything in §3 onward is an implementation of one of them.

1. **One contract, three consumers.** The section content types are defined once and imported
   by the renderer, the validator and the field schema. Adding a section type is a *compile
   error* until all three are updated.
2. **Every visual element is a component; every component is represented in the CMS.**
3. **Editors get exactly four operations**: add a section, remove a section, change an image,
   change text. A fifth operation is a scope decision, not an implementation detail.
4. **Never crash on bad data.** A malformed section is dropped; the rest of the page renders.
5. **Row properties vs. content fields.** *Where a block sits* (visible, background, reveal,
   stack, order) lives on the section ROW. *What it says* lives in `content`. One definition
   of a row property serves all N section types; a content field must be repeated N times.
6. **Defaults are stored as ABSENCE.** If "on" is the default, `true` is never written to
   disk. A row toggled off and back on is byte-identical to one saved before the toggle
   existed. This removes every migration.
7. **The queue guards what the public can see, and nothing else.** Stated once, as one
   predicate, never inlined into an action.
8. **A server action is a public endpoint.** Every rule enforced in the UI is re-enforced in
   the action. A disabled button proves nothing about who called it.
9. **Storage knowledge lives in exactly one module.** Swapping JSON files for Postgres is a
   rewrite of one file.
10. **A design change does not propagate into the CMS.** Restyling a section stops at the
    renderer. Only a *content contract* change (field added/removed/renamed/retyped) touches
    the CMS.

---

## 2. Stack and repository layout

### 2.1 Stack

| Concern | Choice | Why |
|---|---|---|
| Framework | Next.js App Router + React + TypeScript (`strict`) | Server components by default; server actions give a write path with no API layer |
| Styling | Tailwind CSS v4, design tokens in `@theme` | One file holds every raw colour/size |
| Storage | One JSON file per page (target: PostgreSQL via a single ORM) | Versioned in git, diffable in a PR, no infrastructure |
| Auth | Hand-rolled: `scrypt` + HMAC-signed cookie (`node:crypto`) | No dependency; parameters written down rather than defaulted |
| Uploads | Files on disk under `public/uploads/` | No hosted storage service |
| Tests | vitest, node environment, no DOM | Only the content pipeline is tested |

**Dependency discipline:** no UI kit, no CMS library, no state manager, no icon package, no
form library, no validation library. Every one of those was considered and refused. The
validators are ~1200 lines of hand-written narrowing functions; the value is that they
express *policy* (what is required vs. defaulted vs. clamped) rather than shape alone.

### 2.2 Directory layout

The source splits three ways, and import aliases mirror the split so every import states
which side of the boundary it reaches for.

```
content/pages/*.json          The database. One file per page.
content/shared/nav.json       Site-wide blocks — rendered on every page, owned by no page.
content/<locale>/pages/*.json Other languages (see §11).
content/pending/*.json        The approval queue. One file per pending change.
content/users.json            Accounts + password hashes. GITIGNORED.
content/activity/*.txt        Append-only audit log, one file per day. GITIGNORED.
content/leads/*               Lead-capture submissions. GITIGNORED.
public/uploads/               Editor-uploaded images and video.

src/app/                      Routes ONLY. Thin files.
  page.tsx, [slug]/page.tsx   The public site
  admin/**                    The editor
  preview/**                  The preview documents (§9)

src/web/                      The public site.
  sections/                   One file per section type. 1:1 with the CMS `type`.
  primitives/                 Token-bound atoms (Button, Headline, Section, …)
  motion/                     'use client' animation wrappers
  styles/tokens.css           The only file containing raw colour/type values

src/cms/                      The editor. Nothing here renders on the public site.
  store.ts                    WHERE CONTENT LIVES — the only module that knows
  files.ts                    fs + the write lock + canonical JSON
  content.ts                  Validates every stored blob before it renders
  fields.ts                   What each type exposes to an editor; draws every form
  auth.ts, users.ts, roles.ts Sessions, accounts, capabilities
  pending.ts                  The approval queue
  actions.ts                  Every write. Each re-checks the session itself.
  activity.ts                 Append-only audit log
  media.ts                    The picture/video library
  destinations.ts             Every place a link can point
  diff.ts                     "What actually changed", for reviewers
  prefs.ts                    Per-person display preferences (cookies)
  preview.ts                  One-line excerpt of a section, for list rows
  directory.ts, ldap.ts       Optional Active Directory sign-in
  ui/**                       Admin React components

src/shared/                   The contract. Imported by both sides, owned by neither.
  content.ts                  SectionType, SectionContent, Section
  registry.ts                 CMS type → React component
  SectionList.tsx             Renders validated sections in order
  locale.ts                   The languages the site speaks
```

**Rule:** a `@cms` import inside `web/`, or the reverse, means the split is being eroded.
The one deliberate exception is that the public site's lead-capture form has its own action
module in `src/web/`, precisely so the public site never imports `@cms`.

---

## 3. The content model

### 3.1 Shape

```
Page
  slug          string, immutable after creation, one URL path segment
  title         browser title
  description   meta description
  published     boolean — the whole page on/off
  reveal?       absent = on   (page-level animation switch)
  stack?        absent = on   (page-level scroll-behaviour switch)
  nav?          this page's DIFF against the shared nav bar (§11.3)
  sections      Section[]

Section (a "row")
  id            string, stable, e.g. "hero-10"
  type          SectionType
  sort_order    int, gapped by 10 so inserts don't renumber
  visible       boolean
  background?   one of nine named surfaces; absent = the type's own default
  reveal?       absent = on
  stack?        absent = on
  content       the type's own shape

SharedBlock (the nav)
  id, type, visible, content     — same as a row minus sort_order
```

Target SQL shape, for when this moves off files (the JSON layout maps 1:1):

```sql
create table pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null, locale text not null default 'en',
  title text not null, description text,
  published boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (slug, locale)
);

create type section_type as enum ('hero','feature_grid',…);  -- enum ⇒ dropdown

create table sections (
  id uuid primary key default gen_random_uuid(),
  page_id uuid not null references pages(id) on delete cascade,
  type section_type not null,
  sort_order int not null,
  visible boolean not null default true,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index sections_page_order_idx on sections (page_id, sort_order);
```

### 3.2 The type contract (`src/shared/content.ts`)

Three exported pieces, and every other module hangs off them.

```ts
export type SectionType =
  | "nav" | "hero" | "feature_grid" | "faq" | "footer" | … ;

export type SectionContent = {
  hero: {
    eyebrow: string;
    headline: string;          // supports [[highlight]] + real newlines
    body: string;
    primaryCta: Cta;
    secondaryCta: Cta;
    buttonHover: ButtonHover;  // an editor-facing design choice
    trustMarks: string[];
    screen?: MediaRef;
  };
  feature_grid: { … };
  // … one key per SectionType, exhaustively
};

export type Section<T extends SectionType = SectionType> = T extends SectionType
  ? {
      id: string; type: T; sort_order: number; visible: boolean;
      background?: SectionSurface; reveal?: boolean; stack?: boolean;
      content: SectionContent[T];
    }
  : never;
```

**Write `Section` as a distributive conditional, not as a plain object type.** With a naked
type parameter in the `extends` clause, TypeScript distributes it into a real union of N
variants, so `if (section.type === "hero")` narrows `section.content` too. A plain object
version type-checks and silently loses that narrowing, which the renderer depends on.

Shared value types: `Cta = { label, href }`, `MediaRef = { src, alt }`, plus per-type item
types (`CompareRow`, `BoardOffer`, `FaqGroup`, …). Keep them named and exported: the
validators, the field schema and the components all refer to them.

### 3.3 The four parallel tables — and the compile-time enforcement

Adding a section type touches **four** places, and three of them are typed as *total*
`Record`s over `SectionType`, so step 1 alone will not compile:

| File | Table | Purpose |
|---|---|---|
| `shared/content.ts` | `SectionType` + `SectionContent` | the shape |
| `shared/registry.ts` | `SECTION_REGISTRY: { [K in SectionType]: … }` | type → React component |
| `cms/content.ts` | `PARSERS: { [K in SectionType]: (c) => SectionContent[K] \| null }` | the validator |
| `cms/fields.ts` | `SECTION_FIELDS: { [K in SectionType]: SectionMeta<K> }` | the editable surface |

**Never weaken these with `Partial` or a cast.** They are the entire enforcement mechanism —
they are why "a new section type that the editor cannot edit" is unrepresentable.

Adding a type is therefore always one commit:

1. `src/web/sections/PricingCards.tsx` — a server component; props are its content type
2. add `'pricing_cards'` to `SectionType` and its shape to `SectionContent`
3. add entries to the registry, the parsers and the field schema
4. (with a database) extend the enum and seed one example row

### 3.4 Composed vs. sealed sections

**Composed** (the default) — every string, image and link is a CMS field.

**Sealed** — one field or none. Internal layout, motion and timing are hardcoded and never
decomposed. A sealed section is still a CMS row: editors add, remove, reorder, recolour and
hide it; they cannot reach inside it.

Both tests must pass for a section to be composed:

- If an editor changed this field, would the layout still be correct at every breakpoint with
  no designer looking at it? *No → sealed.*
- Does the motion depend on a fixed element count, order or aspect ratio? *Yes → sealed.*

"Sealed" means **fixed structure**, not literally one field. A scroll sequence with 1–3 stops
may expose each stop's screenshot and copy — those are real sentences somebody has to own —
while the choreography (positions, pacing, which side each stop lands on) is *generated from
the count* and is not editable.

---

## 4. Storage (`store.ts` + `files.ts`)

### 4.1 The store is the only module that knows where content lives

One file per page. Read → modify → write the *whole document*. Everything above it goes
through a small set of exported functions, so moving to a database is a rewrite of this
module and nothing else.

Public surface, roughly:

```
listPages(locale)                      every page, for the admin index
getStoredPage(slug, locale)            exactly as stored — hidden sections, unvalidated
getPage(slug, locale)                  ordered, hidden removed, every section validated
createPage(slug, title, desc, locale)  born UNPUBLISHED and EMPTY
updatePageMeta / setPagePublished / deletePage
addSection(slug, type, content, locale)      born HIDDEN, appended at the bottom
updateSectionContent / setSectionVisible / deleteSection
setSectionBackground / setSectionReveal / setSectionStack
setPageReveal / setPageStack / setPageNav
moveSection(slug, id, "up"|"down", locale)
getStoredNav / getNav / getNavFor(slug, locale) / updateNav / setNavVisible
checkSlug(slug, locale)
```

### 4.2 Rules the store enforces

- **A new page is born unpublished and empty.** The slug is a public URL; a page must not
  become reachable in the same click that names it.
- **A new section is born hidden.** It can be filled in before it goes live — and it means
  *adding* a section never needs approval, because it changes nothing public.
- **The slug is immovable after creation.** Renaming a page renames its title, not its URL.
- **Reserved slugs are refused.** Two flavours, both dead ends: names where a static route
  already answers (`admin`, `api`, `_next`, `static`, `preview`, locale prefixes), and names
  taken by an editor screen (`new`, `nav`, `review`, `people`, `activity`, `profile`).
  *Adding a screen under `/admin` means adding its name here, in the same commit* — two were
  missed historically, which left pages that could be created and then never opened. Write a
  test that reads `src/app/admin/` off disk and demands every screen name is reserved.
- **`home` cannot be deleted** — it is the root route, and a route with no content file
  renders a 404 where the front page should be. `published: false` is how you take it down.
- **Slug uniqueness is re-checked INSIDE the write lock**, not just in the action: two editors
  adding the same slug at once would both pass a check made outside it.
- **`moveSection` swaps the two neighbours' `sort_order`** rather than renumbering, so gaps
  survive. If two rows share a `sort_order` (only a hand-edited file can do that), the swap
  would be a permanent no-op — the arrow works once and then never again — so **break ties by
  renumbering the whole list by tens**.
- **Path safety:** a slug is always a single path segment; run it through `path.basename`
  before it reaches the filesystem.

### 4.3 `files.ts` — four properties, not an abstraction

```ts
writeJson(file, data)   // ATOMIC: write a temp file, then rename over the target
readJson<T>(file)       // null for missing file AND for invalid JSON alike
removeFile(file)
appendLine(file, line)  // O_APPEND, lock-free — the activity log's write
readLines(file)
listJsonStems(dir)
serialise<T>(job)       // THE WRITE LOCK
canonicalJson(v) / sameJson(a, b)
```

**Atomic write.** `rename` within a directory is atomic on POSIX, so a reader sees either the
old file or the complete new one. A plain `writeFile` truncates first, so a crash — or a read
landing mid-write — can leave or observe a corrupt file, and a corrupt content file is *the
whole page gone* rather than one section. Format with `JSON.stringify(data, null, 2)` and a
trailing newline so a git diff of an edit shows the changed line and nothing else.

**The write lock.** Every mutation is a read-modify-write of an entire file. Without
serialisation, two overlapping saves both read the same starting document and the second write
wins wholesale — so hiding section A while saving section B silently reverts one of them.
Toggling two sections quickly is enough to trigger it. Implementation is a promise chain
(single Node process, so that is all the mutual exclusion there is to have):

```ts
let writeQueue: Promise<unknown> = Promise.resolve();
export function serialise<T>(job: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(job, job);
  writeQueue = run.then(() => undefined, () => undefined); // one failure can't wedge it
  return run;
}
```

It is **not reentrant** — a job that calls `serialise` again waits for itself and the whole
queue stops. That is why the store also publishes `*Unlocked` primitives: approving a change
writes *two* files (the content file and the queue file) as one indivisible step, so the queue
module takes the lock once and uses those inside it. Three private write queues would be three
queues, which is no queue at all.

**Canonical JSON.** Sort object keys all the way down before comparing. The approval queue
compares "what this was based on" against "what is live now"; `JSON.stringify` orders keys by
insertion, so the same row rebuilt by a different spread compares as different and every
approval would look like a conflict.

---

## 5. Validation (`content.ts`)

One parser per section type, plus small shared narrowing helpers. It runs on content coming
*out* of the store **and** on anything the editor is about to save, so a hand-edited file and a
form submission get identical treatment.

```ts
export function parseSection(row: StoredSection): Section | null
```

`row.type` is typed `string`, not `SectionType`, deliberately: the value comes from a file
TypeScript never checked, so an unrecognised type is a runtime possibility. Looking it up
without a guard calls `undefined` and throws, taking the whole page down instead of one
section.

### 5.1 The required/defaulted policy

State it once and apply it consistently, or the parsers become forty arbitrary decisions:

- A field feeds an interactive element with no absence-guard in its component (a `Cta`; a
  whole card object) → **required**; missing or malformed drops the section.
- A field is the section's entire reason to exist and its component renders visibly broken
  with zero items (`stat_row.stats`, `how_it_works.steps`) → **required non-empty**; an empty
  array drops the section rather than showing a bare band.
- Everything else — plain strings, arrays that read fine empty, every `MediaRef` (image call
  sites already tolerate absence) → **defaults** to `""` / `[]` / `undefined`, and the section
  still renders.

### 5.2 Other validator rules

- **Numbers are clamped in the validator, never trusted from the form.** An input's `min`/`max`
  is a courtesy; a number typed into a form can always arrive out of range.
- **Unrecognised enum values become `undefined`, not a fallback.** Guessing a background colour
  because a value was mistyped repaints a band for no reason.
- **Only an explicit `false` turns an absent-means-on switch off.** Anything else — absent, or
  whatever a hand-edited file happens to hold — is the default.
- **Read tolerantly where two shapes are both plausible.** The list fields in the admin form
  always produce objects (`{href: "/x"}`) while a hand-edited file says `"/x"`; accept both.
- **Rescue old shapes.** When a type's content changes shape, the validator can keep reading
  the previous one. That is cheaper than a migration and it is what makes JSON-file storage
  survivable.
- **Log dropped sections in development only** (`console.warn` with the row id and its
  content), so a broken block is findable without noise in production.

---

## 6. The field schema (`fields.ts`) — the CMS's core idea

This is the description the admin UI reads to draw a form. Every input on every edit screen
comes from here, so **a section's editable surface is declared once instead of hand-built per
type**, and a new section type becomes editable the moment it has a schema.

It **imports nothing but a type.** The editor loads this module and *not* the registry, so
opening the editor never pulls in the section components or anything the public page needs.
Keep it that way.

### 6.1 Field kinds

```ts
type Field =
  | { kind: "text" }        // single-line string
  | { kind: "textarea" }    // multi-line; real newlines are line breaks on the page
  | { kind: "image" }       // { src, alt } — the form draws a picker, nobody types a path
  | { kind: "video" }       // a bare path string; no alt beside it (see below)
  | { kind: "link" }        // { label, href } — the href half gets the destination picker
  | { kind: "href" }        // a bare link target, same picker
  | { kind: "strings" }     // a plain list of strings
  | { kind: "toggle" }      // checkbox
  | { kind: "number"; min?; max?; unit? }
  | { kind: "select"; options: string[] }
  | { kind: "group"; fields: Field[] }                    // a nested object
  | { kind: "list"; itemLabel; fields: Field[]; min?; max? }  // a repeating list of objects
```

Every field also carries `id`, `label` and an optional `help` string. Write the help text
**for the person, not the developer** — it is the only documentation an editor gets, and it is
where you explain couplings ("keep these in the same order as the sections down the page,
because the bar highlights the link whose section you are reading").

`video` is its own kind rather than a companion to `image` because the description of what is
on screen must survive the editor supplying the video as a link instead.

`list.min`/`max` pin the length where the design depends on it — a sealed three-phone
composition cannot take a fourth.

### 6.2 Per-type metadata

```ts
type SectionMeta<T> = {
  label: string;          // what an editor sees instead of `feature_grid`
  description: string;    // one line, so a stranger can identify it
  category: SectionCategory;  // which shelf of the add menu
  anchor?: string;        // the #id its component sets, mirrored here
  sealed?: boolean;
  noLivePreview?: boolean;  previewImage?: string;
  starter: SectionContent[T];   // REQUIRED
  fields: Field[];
};
```

**`starter` is required, and it does two jobs.** It is what a freshly added section's content
starts as — an obviously-placeholder example, so the new block renders at once and the editor
edits words rather than filling a blank form. And the add menu previews a type by *rendering
its starter with the real component*, so a type without one would be a card with an empty
picture. Because it is typed to the section's own shape and a test asserts every starter
passes its own validator, **a new section type does not build until it has an example of
itself**.

**Starters must never carry a plausible-looking real value** — no rate, no fee, no licence
number, no dated promotion, no named partner. An example left in from a starter is exactly how
an unapproved claim gets published. Name the *kind* of thing ("Restaurant name", "Groceries").

**`anchor` is mirrored here, not read from the component**, because this module imports no
component. Keep it in step with the `id=` on the matching component; a type with no anchor is
simply not offered as a link target.

### 6.3 Editor-facing design controls

A few visual choices are deliberately handed to editors as `select` fields (button hover
effect; how a coupon is printed). The rule that makes it safe: **every option must be pure
decoration that carries no word, no figure and no category**, so no combination an editor can
reach loses information, fails the contrast floor, or needs translating. Adding an option
touches exactly three typed places: the union in the contract, the component's class map
(a total `Record` over the union), and the field's `options` list.

---

## 7. Rendering the public site

```tsx
export function SectionList({ sections }: { sections: Section[] }) {
  return sections.map((section, i) => {
    const entry = SECTION_REGISTRY[section.type];
    if (!entry) return null;                       // belt to the validator's braces
    const { Component } = entry;
    const continuation = entry.runsOn && sections[i - 1]?.type === section.type;
    return (
      <Component
        key={section.id}
        content={section.content as never}
        pad={continuation ? "continuation" : undefined}
        surface={section.background}
      />
    );
  });
}
```

- `content as never` is the one narrow escape hatch: `content`'s shape is tied to
  `section.type` by construction, but TS cannot correlate a mapped `Record`'s value type with
  a union member across two separate property reads. `never` is assignable to any prop type,
  so this is not a blanket `any`.
- `surface` is passed straight through and each component applies it to *its own* default —
  `<Section surface={surface ?? "its-own-default"}>` — so the default stays where the design
  is, rather than in a table in the registry.
- `runsOn` is declared per type rather than hardcoded by position, so "two of these in a row
  read as one band" keeps working when an editor reorders the page.

**Chrome sections.** `nav` and `footer` are real, editable CMS rows — their copy (legal text,
links) is exactly the kind of thing that gets edited — but they are rendered *outside* the
ordered stack: the nav above `<main>`, the footer as its own `<footer>` landmark. Semantics
are unchanged from a hand-composed page.

**Backgrounds are one choice, never two.** Define nine surfaces as CSS classes, and have each
`.surface-*` rule **re-point the ink tokens in the same rule that sets the colour**:

```css
.surface-midnight { background: var(--color-primary-midnight);
                    --color-ink: white; --color-ink-body: …; --color-ink-highlight: …; }
```

Then every band-level colour in the section components reads `var(--color-ink…)` and never
names a colour. That is what makes "editors can recolour any band" safe: it is impossible to
pick a background that leaves unreadable text, because the text colour is not a separate
decision. Measure all *surfaces × text roles* combinations against 4.5:1 in a browser once,
and exclude the types where it makes no sense (a full-bleed video band).

---

## 8. Accounts, sessions and roles

### 8.1 Passwords (`users.ts`)

`scrypt` from `node:crypto`. Hash format `scrypt$N$r$p$salt$key`, all base64url — **each hash
carries its own parameters**, so raising them later does not invalidate anyone; an old hash
still verifies with the numbers it was made with.

```ts
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64*1024*1024 };  // ~16MB, ~50ms
const KEY_LENGTH = 64;
const MIN_PASSWORD_LENGTH = 10;   // long enough not to be guessed; no character rules
```

Set `maxmem` well above what the numbers need, so the figures can be raised without also
remembering that line. Compare with `timingSafeEqual`. **Verify a decoy hash when the username
does not exist**, so a missing account and a wrong password take the same time.

`content/users.json` is **gitignored** — it holds password hashes. That has a consequence
worth stating plainly: a fresh clone, or a deploy to a new host, has *no accounts at all*.

### 8.2 The bootstrap owner

An `ADMIN_PASSWORD` environment variable is a real, working Super User account that lives in
the environment rather than in the file (username `owner`, or `ADMIN_USERNAME`). No stored
account may take that name. It exists so:

- a new deployment can always be got into, and its first job is to add real accounts;
- **with no `ADMIN_PASSWORD` set, the editor is OFF, not open.** A missing env var must never
  be a way in. This is the first check in the auth module.

Its `hash` field is a random non-`scrypt$` string, which is also how directory accounts are
represented (§8.5) — the verify function refuses anything without the `scrypt$` prefix.

### 8.3 Sessions (`auth.ts`)

A signed, httpOnly cookie naming **who** is signed in — not merely that somebody is. Identity
is load-bearing: every pending change carries an author and approving your own work is refused.

```
cookie value: `${userId}.${expiry}.${hmac}`
signing key:  HMAC-SHA256(ADMIN_PASSWORD, "way-cms-session-v2")
signature:    HMAC(key, `${userId}.${expiry}.${userPasswordHash}`)
maxAge:       8 hours;  httpOnly, sameSite=lax, secure in production
```

Three properties fall out of that construction, each one line of code:

- Changing the owner password invalidates **every** session, everyone's.
- Because the signature covers *that account's password hash*, changing one person's password
  — or deleting them — ends their sessions and nobody else's, at the next request, **with no
  session list to keep**.
- `currentUser()` re-reads the account on every call, so a deactivated account stops working
  on its *next request* rather than at its next sign-in. That matters: otherwise a leaver
  keeps working for the rest of the day.

Parse the token by splitting from the **right**, so a future id shape cannot quietly split it
wrong. There is no store of issued tokens; deactivating the account is the revocation.

### 8.4 Roles and capabilities (`roles.ts`)

A person holds a **set** of roles, not one — "authorizer and editor at the same time" is a
real combination and is the entire reason the approval rule takes the change as well as the
actor.

| Role | Holds |
|---|---|
| **Super User** (`super_admin`) | view, edit, upload, review, manage users, view activity |
| **Authorizer** | view, review |
| **Editor** | view, edit, upload |
| **Viewer** | view only — a real answer to "let them see it without letting them touch it" |
| **Manager** | manage users + view queue, and **not** view content |

Capabilities: `view_content`, `edit_content`, `upload_media`, `review`, `view_queue`,
`manage_users`, `view_activity`.

Design notes that matter:

- **`edit_content` is deliberately coarse** — it covers words, pictures, colours, order,
  adding and deleting. Splitting it further invents distinctions nobody asked for, and every
  extra capability is another row of the matrix that has to be right.
- **`view_queue` sees; `review` decides.** A Manager reads every submitted change and its
  author and can decide none of them. Every approve/reject action requires `review`.
- **Manager has no `view_content` by definition, not by oversight** — a Manager who could open
  a page would have the whole editor.
- **No node imports in this module.** Client components (the sidebar) need to know what the
  signed-in person may reach so they stop offering links that would only bounce.
- Rules are stated **once**, here. A capability check written inline in a form is a rule
  enforced in one place; there are eleven.

Two functions carry the subtlety:

```ts
canApprove(actor, change)  // review capability AND (super_admin OR actor.id !== change.authorId)
landingFor(actor)          // where to send someone whose account cannot use this screen
```

`landingFor` returning **`null`** is the important case: an account whose roles were all
removed by hand has nowhere to be sent, and a guard that redirected anyway would spin. The
dashboard answers `null` by rendering a plain "this account cannot reach anything" panel,
which is a page and not a loop. (A Manager bounced off a content screen must likewise not be
bounced to the dashboard, which is itself a content screen.)

Also: **accounts are deactivated, never deleted.** Deleting frees the username for reuse and
makes the audit log's names ambiguous forever. `active` is stored as absence (only `false` is
written). Remove the delete *action* too, not just the button — an exported server action is a
reachable endpoint with or without a form.

### 8.5 Optional: Active Directory sign-in

Only *who answers the password question* changes. Everything downstream reads the same stored
user. Rules, if you build it:

- **Local first, then the directory.** That order keeps the bootstrap owner working when the
  controller is unreachable — the state in which somebody most needs to get in. The cost is
  one decoy `scrypt` per directory sign-in, to keep the local path's timing even.
- **A directory account still gets a local row**, with no password hash (`ad$<random>`).
  Pending changes, locks and every existing audit line name a user by id; an identity lasting
  only as long as a session would orphan all three.
- **Four outcomes, never one `null`**: rejected / no-role / inactive / **unreachable**.
  Collapsing them fails in both directions — reporting a downed controller as a bad password
  sends everyone to reset passwords that were never broken, and the reverse leaks which
  usernames exist. The *screen says the same thing for all four*; only the audit log tells
  them apart, and "directory unreachable" is its own action so a network fault does not read
  as an attack.
- **Roles are read at sign-in, not per request.** Making them live means an LDAP round trip on
  every keystroke of a form.
- **No group ⇒ no access.** No default role.
- **Two structural refusals**: an empty password never reaches a socket (an LDAP
  "unauthenticated bind" returns SUCCESS and is the classic total bypass in hand-rolled LDAP
  logins), and plaintext `ldap://` is refused in production. Encode filter values directly
  rather than splicing them into a filter string, so injection is unreachable by construction.
- Follow nested group membership — direct membership alone means a `CMS-Editors` group
  *containing* `Marketing` grants nobody anything, which looks exactly like a wrong mapping.

---

## 9. The approval queue (`pending.ts`)

### 9.1 What a change is

A `before`, an `after`, and an author, for exactly one addressable thing. `before` is what was
live when the editor started, and it is the whole reason this is safe.

**Four kinds of target:**

```
section  one block: its words, picture, colour, visibility — the WHOLE row
order    the running order of one page's blocks
page     a page's title, description, published flag, and its page-level settings
nav      the site-wide bar
```

The section target carries the **entire row** rather than one field, so hiding a block,
recolouring it and rewording it are *one* reviewable change instead of three that have to be
approved in the right order. Order is separate because a move touches two rows at once and
neither is meaningful alone. Page-level settings (nav diff, animation switches) **ride the
page target** rather than getting one of their own, so one page never has two things waiting
in Review.

### 9.2 One record per thing, not per edit

The filename is derived from the target (hash the canonical target object), so an editor who
saves a block six times before submitting leaves **one** change, not six. `before` is kept
from the first save — that is the baseline the work was done against. Re-reading it on every
save would quietly launder somebody else's edit into this change.

*Exception:* editing a **rejected** change starts again from what is live now, because the
reviewer's objection was to the old attempt.

If an edit brings a value back to what is already live, **delete the record**. Offering a
reviewer a change with an empty diff is not honest.

### 9.3 Statuses

```
draft      the editor is still working; only they see it
submitted  in the queue; LOCKED, so a reviewer is never reading a moving target
rejected   sent back with a reason; editing it makes it a draft again
```

Approved changes are **applied and their file deleted**. The queue stays a queue; git (and the
activity log) hold the history of what the approval actually did.

Drafts are private to their author. A reviewer's queue that filled up with other people's
half-typed sentences would stop being a queue.

### 9.4 Routing: does this go live, or into the queue?

**The queue guards what the public can see. Nothing else.** State it once, as one predicate
per target kind, and never inline it into an action:

```ts
sectionChangeIsPublic(page, before, after) =
  page.published && (before?.visible || after?.visible)
orderChangeIsPublic(page, movedIds) =
  page.published && the moved rows include a visible one
pageChangeIsPublic(page, after) = page.published || after?.published
navChangeIsPublic(nav, after)   = nav.visible || after?.visible
```

Consequences, all deliberate:

- An **unpublished page is a private workspace** — an editor builds a whole page freely and
  submits *one* change, "publish this", which a reviewer approves after looking at the
  finished thing. The alternative was fifteen approvals for a page nobody had ever seen.
- A **hidden block on a live page is likewise private**, and the change that un-hides it
  carries its content, so the reviewer sees what they are letting out.
- **Adding a block never queues**, because a new block is born hidden.
- **Deleting or rewording a visible block on a live page always queues.**

### 9.5 Locking

A pending change is keyed by what it changes, so a second person editing the same block would
overwrite the first person's record — their work *and* the `before` baseline that makes
approval safe, both gone. So:

**A thing with an unapproved change on it is locked to everyone but that change's author** —
including a Super User, who unlocks it by approving, sending it back or discarding it in
Review. One rule, no theft.

A **submitted** change is locked even to its author; they withdraw it first.

A subtle bug worth pre-empting: reorder arrows must be disabled only when the order change is
locked to *somebody else*. Disabling them whenever any order change exists disables them for
the change's own author — the "moves once, then the button stops working" bug.

### 9.6 Approval

Under **one lock**, so nothing can slip between the check and the write:

```
read the change            → not-found
status must be submitted   → wrong-status
canApprove(actor, change)  → own-work
read what is live now      → gone (a distinct MISSING sentinel; null is a real value)
sameJson(live, before)     → stale   ← THE IMPORTANT ONE
apply(after)
delete the queue file
```

**A stale change is REFUSED, never re-applied.** Applying anyway silently destroys whoever
moved it in the meantime. Storing `before` exists for exactly this check. The message must
tell the reviewer what to do: send it back and ask for it to be made again against the current
version.

**Approving your own work is refused for everyone but a Super User**, enforced in the queue
module as well as in the UI. A person holding both roles *sees* their own submissions in the
queue, greyed out with a reason — hiding them would leave someone wondering where their work
went.

### 9.7 The write choke point (`actions.ts`)

Every server action asks two questions, in this order, and **both** are re-asked on the server
because an action is a public endpoint:

1. **May this person do this at all?** — `requireActor(capability)`; redirect if not.
2. **Does it go live, or into the queue?** — one shared `applyOrStage()` helper.

```ts
async function applyOrStage({ actor, target, label, page, locale,
                              isPublic, after, what, apply }) {
  const decision = await route(actor, target, isPublic);
  if (decision.mode === "blocked") return "blocked";
  if (decision.mode === "direct")  { await apply(); return "live"; }
  return (await stageChange({ target, label, page, after, actor })).ok
    ? "staged" : "blocked";
}
```

`apply` is **only ever called on the direct path**, so an action cannot write live content by
accident. This is also the single place every content edit is written to the audit log, for
the same reason: one place, so a new action cannot forget.

Every section action begins by loading three things: the page, the block **as it is live**, and
the block **as its editor is currently working on it** (their unapproved version when they
have one) — so an editor's second edit builds on their first rather than silently reverting to
live copy.

After a write: `revalidatePath("/", "layout")` when something went live, admin paths only when
it did not. Redirect back to the screen with a status in the query string.

---

## 10. The editor UI

### 10.1 Shell and gate

Everything under `/admin` renders inside one layout that:

- returns a "the editor is switched off" panel when no `ADMIN_PASSWORD` is set;
- returns the sign-in form when nobody is signed in — **so a screen added later cannot forget
  to check**;
- is `export const dynamic = "force-dynamic"` (a cached admin screen shows stale copy) and
  `robots: { index: false }`;
- reads the page list, the shared nav's state and the queue counts *once*, in a server
  component, and hands them to the client chrome as plain props.

Sort the page list by **how much is on each page**, ties broken by title. Filesystem order is
arbitrary and differs between a laptop and a server; a fully determined order never reshuffles
between renders.

**Three different queue numbers, and the differences matter:** what *this* person can act on
(their own submissions excluded, since approving them is refused); their own drafts and
sent-back work; and everything submitted regardless of who may act on it (the number a
read-only queue account watches).

### 10.2 Screens

```
/admin                       dashboard: "what needs you", then the site at a glance
/admin/new                   create a page
/admin/nav                   the site-wide navigation bar
/admin/[slug]                a page: contents on the left, the page itself in a right rail
/admin/[slug]/nav            this page's changes to the shared bar
/admin/[slug]/[sectionId]    one section's fields
/admin/review                the queue — submit, approve, reject, withdraw, discard
/admin/people                accounts
/admin/activity              the audit log (one capability only)
/admin/profile               your own account and display preferences
```

Screen-level notes:

- **The dashboard is personalised by capability at the top**, shared facts below. It must also
  answer "what happens when I save?" — which is not the same answer for everybody, so the
  panel says whichever is true for the person reading it. A single sentence that is right for
  one role and wrong for another is worse than none.
- **The page screen is two columns**: the page's *contents* on the left, the page *itself*
  (name, address, published, delete) in a sticky right rail. Those four are about the page as
  a whole rather than any block on it. On a narrow screen the rail stacks underneath — which
  is why nothing on the left may say "on the right", and why any button in the rail is
  rendered **twice** with responsive classes.
- **Every list row quotes the section's own words.** Fifteen rows labelled by type name alone
  are indistinguishable to a person who thinks in headlines. Build the excerpt from the *raw
  stored blob*, not validated content — the list must describe broken sections too, which is
  exactly when an editor most needs to recognise one. Prefer keys like
  `headline / title / quote / question / body`; skip mechanical ones (`src`, `href`, `alt`,
  `id`, `type`); strip highlight markers and collapse whitespace.
- **`/admin/profile` asks for no capability** — nothing on it is visible to anyone else.
  You change *how the editor looks to you*, never *who you are*: name, username and roles are
  read-only facts naming who to ask, because a name its holder could rewrite makes their own
  audit history unreadable. Its preference action takes **no account id**, so it changes the
  signed-in person or nobody. It is not logged: moving your own menu changes nothing anybody
  sees.
- **Display preferences are cookies, not account fields.** The bootstrap owner is synthesized
  from an env var and has no stored record, so an account field could not hold a preference
  for the one account every fresh deployment has. And where the chrome sits is a fact about the
  screen you are looking at, not about who you are.
- **The chrome's "what to offer" rule lives in one module** worn by both the top bar and the
  side rail. A rule that lived in both files would eventually be widened in only one of them.
  It is a courtesy, never the enforcement — leaving a link out saves somebody a bounce; it
  stops nobody.
- **Viewers get controls left OUT, not drawn dead.**

### 10.3 The schema-driven form (`SectionForm`)

One client component draws every edit form from the field schema.

- The whole section's content is held in React state as **one object** and submitted as JSON
  in a single hidden input. That keeps arbitrarily nested lists (footer columns each holding
  their own links) working without inventing a form-encoding scheme, and means the server
  action receives exactly the shape the validator expects.
- Because no field input carries a `name`, controls may sit **outside** the `<form>` element
  and still work — which is what lets a server-rendered delete `<form>` live in the same rail
  without nesting forms (HTML forbids that).
- The save action is a **prop**, so the same form saves something that is not a section on a
  page (the site-wide nav posts to its own action and ignores `slug`/`sectionId`).
- The media library is read on the server and handed down, **and also held in state**, so a
  picture uploaded in one field appears in every other field's picker immediately, before any
  save or reload.
- Every top-level ON/OFF switch is a **card of its own**, not an input among the fields:
  switches are a different kind of decision from writing.
- The save bar rides the bottom of the viewport, so saving never means scrolling.

### 10.4 Link fields offer real destinations

Never ask an editor to remember that the features band answers to `#features`. Build the
destination list **from the content itself** — the pages that exist, and the sections actually
on them, with each section's anchor read from its `SECTION_FIELDS[type].anchor`. A page
created five minutes ago is immediately offered; a deleted section stops being. Nothing is a
hardcoded list of URLs. Flag off-site (unpublished) pages in the label. Editors can still type
an external address by hand.

### 10.5 The reviewer's diff (`diff.ts`)

Two JSON blobs side by side is not a comparison; it is the raw material for one. Flatten both
to leaf values and report only the leaves that differ, with a readable path (`cards[1].title`).
Deliberately shallow in ambition:

- **no move detection** — a list item that shifted reads as two changes, which is honest about
  what the file now says;
- **no per-word text diff** — the whole old string and the whole new string, because half a
  sentence highlighted is harder to read than both;
- **arrays compare by index**, matching the renderers' keying rule (§13).

Pure, no IO, no React, so it can be tested directly.

---

## 11. Previews

Three separate mechanisms, and the distinction between them is the whole performance story.

### 11.1 The preview document

`/preview?type=…` renders **one section, by the real component, in its own document**, loaded
in an `<iframe>`. Two reasons it is a separate document rather than a corner of the admin page:

- **Isolation.** Sections own their own scroll behaviour, fixed-position motion and sometimes a
  canvas. Rendered into the admin page they would set CSS variables on the editor's own
  document and pin things over the editor's own scroll. In a frame they can only reach their
  own viewport.
- **Fidelity.** The frame gets the root layout and nothing else, so a section renders against
  the same fonts, tokens and reset the public site gives it.

The frame loads at a fixed **desktop width (1280)** and is scaled down with a transform, so
what an editor sees is a small photograph of the real band — right proportions, right type
scale, right colours — and not a phone-width version of it, which is a different design.

`/preview` is gated exactly like `/admin`, and signed out it returns **404, not a refusal** —
a refusal advertises that it exists.

### 11.2 Stills: the add menu ships zero JavaScript

The add menu opens ~29 preview frames at once. A *page* in the App Router always arrives with
the React runtime behind it whether or not anything on it is interactive — measured on a
production build, that was **665KB of JavaScript per frame, 17.8MB in total**, to show
pictures that never move. That is what made the editor heavy on an old laptop.

The fix: `/preview/still` is a **route handler** that fetches `/preview` over the loopback and
returns it with every `<script>` (including Next's inline flight payloads) and every
`as="script"` preload stripped out. Result: **0MB of JavaScript, 0ms of main-thread blocking**
with all frames loaded.

Why stripping is safe: a preview is already `pointer-events: none`, `aria-hidden` and
`tabIndex={-1}` — nothing in it was ever meant to be used — and every section's server-rendered
markup *is* its resting state. Scroll-reveal never arms, motion libraries never mount, video
shows its poster. **Anything that makes a preview interactive breaks this.**

Rendering the page by hand instead of fetching it would mean reproducing its layout, fonts and
stylesheet link and keeping all three in step forever. The loopback request cannot drift.

**Cache it, keyed by a source stamp.** In production the stamp is the **process start time** —
it must *never* be a literal, because the ETag derives from it and a constant one survives a
deploy: every browser that had opened the menu would `If-None-Match` its way onto pre-deploy
markup forever. Two servers behind a balancer get two stamps and miss each other's caches,
which costs a render and can never serve a stale one — the correct direction to fail in.

In development the stamp is the **newest mtime anywhere under `src/`** (memoised for 250ms).
Walking the tree costs ~1.7ms against the ~55ms render it saves; touching any component drops
the whole map, so an edit is never hidden. Measured: a reopened menu went 2.3s → 0.37s. Send
`no-cache` in dev — that means "ask first", not "do not store", and the ETag answers it with a
304 that renders nothing. Send `private, max-age=300` in production. **`Vary: cookie`**, or a
language switch keeps serving the old direction's stills.

**Measure against a production build, never `next dev`.** Dev compiles per request and runs
React unminified; its numbers are not the product's.

**A loaded frame is never let go of.** Releasing off-screen frames was worth it when each cost
a React boot; once that was zero it bought nothing and cost a preview that visibly vanished and
came back while scrolling. Closing the menu unmounts them all, which is the bound that matters.

### 11.3 Live preview: two races to fix

The edit screen's preview loads `/preview/live` (its own route, because a route is what Next
splits code by) and receives content over `postMessage` as the editor types. Two races, both
invisible until the preview is on screen the whole time:

- **The iframe is server-rendered with its `src`, so it can finish loading before React
  attaches `onLoad`.** The event is gone, "ready" never flips, and the panel stays a grey box
  with the document drawn behind it at `opacity: 0`. Fix: on mount, look for the document's own
  marker element — *not* `readyState`, which reads "complete" for the `about:blank` a frame
  holds first.
- **`load` fires when scripts have RUN, not when React has MOUNTED.** The first `postMessage`
  lands with no listener and is gone — `postMessage` is fire-and-forget, not queued — leaving
  the panel showing the *type's example copy* instead of the block's own words until the editor
  next types. Fix: **the frame asks** (`postMessage` a "ready" ping outward) and the editor
  answers the frame that asked. Waiting to be asked cannot race.

Debounce redraws by ~120ms. There used to be no wait, on the reasoning that a redraw is only a
state update inside a frame that already exists; that holds for a small notice and not for a
heavy animated band, where redrawing on every keystroke is felt *in the form* — the preview
stealing the main thread from the field being typed into.

### 11.4 Where the preview goes on screen

It opens **full screen from the save bar**, as a native `<dialog>` + `showModal()`.

Two rejected arrangements, and why:

- *Stacked above a form several screens long* — checking a field near the bottom meant
  scrolling up, looking, and scrolling back, for every change.
- *Pinned in a second column* — a 1280px band in half the working width is judged at ~55% in a
  box that also scrolls inside itself: enough to answer "is a hero there", not "does this hero
  look right". Worse, the breakpoint had to be a **container** query (the editor's chrome is
  either a sidebar or a top bar at the reader's choice, so the same window is two different
  working widths), which meant the layout changed for a reason invisible from the window.

Full screen on demand **has no breakpoint to be on the wrong side of.** A native `<dialog>`
gives the focus trap, the Esc key and the inert background from the browser rather than
hand-rolled — and being in the top layer is what lets it escape a `backdrop-blur` containing
block that a positioned div could not have got out of. Mount the frame **only while the window
is open**, so a screen at rest pays nothing for a preview nobody is looking at.

**No keyboard shortcut**: the obvious one is ⌘P, and ⌘P prints. A read-only viewer still gets
the button, because looking is not editing.

---

## 12. Internationalisation

**One directory tree per language.** The default language keeps the original paths
(`content/pages/`, byte-identical, no migration); another language is the same two directories
under its code (`content/ar/pages/`). This maps 1:1 onto `unique (slug, locale)` in the SQL
target.

Rules:

- **Every store function takes its locale REQUIRED, never defaulted.** A default would let a
  missed call site silently edit the default language while the editor's toggle says otherwise
  — the one failure mode this design must not have. The compiler enumerates the call sites
  instead. (A *component prop* may default, because the store's required parameter has already
  forced every data path to name its language.)
- **The default language is ABSENCE everywhere** — queue targets, keys, cookies — so
  pre-locale records keep their identity. Build targets through one helper that enforces it.
- **Two languages' versions of a block are two targets**: two records, two locks, two
  approvals. An editor translating a block never locks the original.
- **ONE toggle flips the whole editor** (a cookie), with a persistent "you are editing the X
  site" notice and the language appended to queue and audit labels.
- **Queue badges stay all-languages** (approving is global — a reviewer whose toggle says
  English must not see a quiet badge while other work waits); page lists follow the toggle.
- Resolve the edit locale **once** per request, in the layout, and thread it as a value, so one
  screen cannot read the cookie at a different moment and disagree with the bar above it.
- Public routes for a non-default language live under `/<code>`, with an RTL wrapper where
  needed, **no fallback to the default language**, the code reserved as a slug, and a
  pathname-computed switcher.
- A language that is *declared but not built* should appear in listings marked "not yet",
  and be **unrepresentable as an edit mode** — so no route, store call or queue record can
  carry it by accident.
- **Seeding is not translating.** Say so loudly in the docs. Never machine-translate copy a
  regulated business is accountable for.

**Per-page navigation as a DIFF, never a copy.** The bar has one home and every page inherits
it; a page stores only `{ add, hide }` — links it alone shows and shared links it alone leaves
out. A full nav per page is simpler to build and is exactly the failure a duplicated footer
already demonstrates: the same words in *n* files, and a wording change that has to be made *n*
times. Binding rules:

- `hide` matches on **where a link points**, not on position or label, so reordering keeps the
  right link hidden and renaming keeps it hidden. (Changing a shared link's target un-hides it,
  *visibly* — the better of the two failures.)
- Added links go on the **end**; an insertion mid-list would break a marker that walks the list
  top-down.
- An empty diff is stored as **absence**, on disk and in the staged value — which is also why
  the queue must *strip* page-level settings before rebuilding a page rather than spreading
  over them, or approving a *removal* would do nothing.
- **Hiding the bar site-wide still beats everything.** A page cannot bring back a bar the whole
  site has switched off.
- Parse tolerantly: hand-edited files write bare strings, the admin's list fields write objects.

---

## 13. The audit log

The queue answers "what is waiting". It cannot answer "what happened", because approving a
change **deletes** it. That leaves the CMS with no memory: a block whose words changed on
Tuesday has nobody's name on it by Wednesday.

- **One line of JSON per event, appended, to a file named for the day**
  (`content/activity/2026-08-10.txt`). A log in a JSON array would have to read, parse, extend
  and rewrite the whole document on every click — quadratic in its own length, and taking the
  write lock on the CMS's busiest path. `O_APPEND` is one syscall and takes no lock at all:
  the kernel resolves the offset and the write in one step, so concurrent appends of short
  lines interleave as separate lines.
- **Nothing updates or deletes an event.** That is what makes it worth reading: an audit trail
  you can edit is a diary.
- **One file per day** sorts chronologically, so a screen showing the last sixty events walks
  days backwards and stops as soon as it has enough — it never opens last month's files. It is
  also the only pruning mechanism anyone needs: delete old days.
- **`.txt` because it is meant to be opened.** Each line is still one JSON object (so the
  screen can read it back without a parser free text would need and could not be trusted to get
  right), but a line reads as a sentence in any editor.
- **`record()` swallows every error.** A full disk or a read-only mount must never turn a
  successful save into a failed one — the log describes the work, it is not the work. The cost
  is honest: a lost line is lost silently. The alternative is an editor's afternoon lost loudly.
- **Write at the choke points**, not in each action: inside `applyOrStage`, and — for queue
  decisions — **read before the decision is taken**, since approving deletes the record.
- **Failed sign-ins carry the username tried and never the password.**
- **Sign-ins live in their own section**, not the main feed. Arriving and leaving is not an
  edit, it happens far more often, and a log where every approval sits three rows below
  somebody's morning sign-in is a log nobody scrolls.
- Actions are coarse **verbs** (`content_live`, `content_queued`, `content_blocked`,
  `section_added`, `page_created`, `media_uploaded`, `change_submitted`, `change_approved`,
  `change_rejected`, `user_added`, `user_deactivated`, `signed_in`, `sign_in_failed`, …),
  grouped into kinds (`content` / `review` / `people` / `session`) — because the real question
  is "show me everything anyone published", not "show me `content_live`".
- **Gitignored.** Everything else under `content/` is tracked because it *is* the site; this
  records the site being **operated**, grows on every click, and would leave the working tree
  permanently dirty.
- Reading it is its own capability, so widening it later is a one-word change.

---

## 14. Media

One module knows where pictures and video live. Today: the files already sitting under
`public/`, plus anything uploaded, which lands in `public/uploads/`. A component's `src` is the
path the browser asks for, so **listing the directory IS listing the library** — there is no
index to keep in step with the files.

- Uploads go in their own folder, not next to brand artwork extracted from the source-of-truth
  assets, which is not an editor's to overwrite.
- **Allow only extensions a browser will actually render.** In particular, refuse `.mov` — it
  is what a phone hands you and outside one browser it will not play. Listing it means an
  editor uploads a file, sees it in the picker, chooses it, and gets a black rectangle. A
  silent failure is the one kind this picker exists to prevent.
- Sanitise filenames; cap file size; raise the framework's server-action body limit **above**
  the app's own cap, so an oversized file gets a readable message from the action rather than a
  rejected request.
- Alt text is a CMS field, never derived from a filename; decorative images get `alt=""`.
- **Known limit, worth writing down:** uploading needs a writable filesystem, and on serverless
  hosts `public/` is served from the build output — so a file written at runtime would not be
  served. Choosing an existing picture works everywhere.

---

## 15. Tests

Only the content pipeline is tested. No component snapshots, no e2e, no visual regression.
What that covers, and why each one earns its place:

- **Every starter passes its own validator.** This is what makes `starter` required meaningful
  — a new type cannot ship an example that would be dropped on sight.
- **Every parser**: required fields drop the section, defaulted fields survive absence, numbers
  clamp, unknown enums become `undefined`, old shapes are still rescued.
- **`parseSection`** on unknown types, non-object content and `{}`.
- **The store**: slug rules, reserved names, the tie-break in `moveSection`, absence-storage of
  every default-on switch.
- **The queue**: staging reuses the baseline, an edit back to live deletes the record, stale
  approval is refused, own-work approval is refused, locking.
- **Capabilities**: every role × every capability, and `canApprove` for the both-roles case.
- **Reserved slugs vs. the real `src/app/admin/` directory listing**, read off disk.
- **Anything that fails silently** — the BER encoder and empty-password guard in the LDAP
  client, the group matching.
- **The audit log**: it records, and a failure to record never propagates.

Pin the test include to `src/**` — a standalone build copies test files into its output, and
the default excludes may not cover it, which makes every test run twice and the two copies race
each other on the real content directory.

---

## 16. Renderer rules the CMS depends on

These live in the public site but exist because content is editable:

- **Key every editor-editable list by POSITION, never by content.** Two footer columns both
  called "Column title" collide and React drops one. This bug recurred in ten components; fix
  it everywhere and keep content keys only for code-defined constants that cannot collide.
- **A filtered/paged list hides items, never unmounts them.** If a scroll-reveal marks each item
  once, an item removed and put back returns without its flag and sits at `opacity: 0` for
  good. It also means search still finds what is not on screen, and the whole list is there
  with JavaScript off.
- **Every section degrades**: absent optional fields, missing image, empty array, `content = {}`
  → renders a sensible subset or nothing, never throws.
- **Every animation needs a `prefers-reduced-motion` path** that renders the final state
  immediately.
- **Anything expressible as a CSS transition is a CSS transition.** Convert interactive pieces
  to native elements where possible (`<details>/<summary>` for an accordion) — it works before
  hydration and with scripts off, which is what a multi-second hydration window on a phone
  otherwise costs you.
- **Row-level switches reach the client by POSITION** (`main > section:nth-of-type(n)`),
  computed from the same rendered array the markup came from, rather than every section
  component forwarding a prop.
- **Guarantee nothing is ever left invisible.** A reveal-on-scroll needs three: the hiding rule
  is scoped to a flag set by a head script; that script drops the flag after ~2s unless the
  observer reports in; and reaching the bottom of the page reveals whatever is left (use a
  fixed pixel bottom margin, never a percentage).

---

## 17. Deployment

- **The whole project runs in one container.** Standalone output; the runtime image carries no
  source, no `node_modules` and no toolchain.
- **The content and uploads mounts are not optional.** Unmounted, the container accepts every
  edit and loses all of them when it stops — the silent failure. They are **bind** mounts
  because the content IS the repo, and an edit must show up in `git status`.
- **Keep the users file out of the build context.** The build copies it into the standalone
  output, so without an ignore rule the password hashes travel in the image.
- Bind to `0.0.0.0` inside the container, or the framework binds to localhost and the published
  port does nothing.
- **A writable volume is what makes the file-backed CMS work in production.** On a serverless
  host with no disk, reads work everywhere and saving does not. Decide this before you promise
  editing in production.
- Drive everything through a Makefile so no host needs a Node install, and keep an npm-based
  twin of each target as the fallback.

---

## 18. Build order

Each step is usable on its own; nothing below is needed to prove the step above.

1. **Tokens.** Extract every colour, type size and radius into one file. A hardcoded hex
   anywhere else is a bug.
2. **The contract.** `SectionType`, `SectionContent`, `Section`, plus the shared value types.
3. **Two or three real section components** and the registry. Render a page from a hardcoded
   object.
4. **`files.ts`** — atomic write, the lock, canonical JSON.
5. **`store.ts`** — read a page from JSON, render it. The site is now content-driven.
6. **`content.ts`** — validators + `parseSection`. Feed it deliberately broken rows.
7. **`fields.ts`** — the field schema and starters for the types you have.
8. **`SectionForm`** — one component that draws any form from a schema. The CMS now exists.
9. **`auth.ts` + a single password.** Gate `/admin` in the layout.
10. **The admin screens**: page list, section list, edit, add, reorder, hide, delete.
11. **The preview document**, then the still route, then the live route.
12. **Media**: the library, the picker, upload.
13. **`users.ts` + `roles.ts`** — real accounts and capabilities. Re-check in every action.
14. **`pending.ts`** — the queue. Add `applyOrStage` and route every action through it.
15. **`diff.ts`** and the review screen.
16. **`activity.ts`** and its screen.
17. **Row-level properties**: background, and any placement switches.
18. **Locales**, last — it touches every store signature, so do it when the signatures have
    stopped moving.

---

## 19. Failure modes this design has already hit

Read this list before deciding a rule above is over-engineered. Each line is a bug that shipped.

| Symptom | Cause | Rule that fixes it |
|---|---|---|
| A section hides or un-hides itself | Two overlapping read-modify-writes | The write lock (§4.3) |
| Every approval reports a conflict | Key order differs between two spreads of the same row | Canonical JSON (§4.3) |
| A reorder arrow works once then stops | Two rows share a `sort_order` | Tie-break by renumbering (§4.2) |
| A page saves and can never be opened | Its slug collides with an admin screen name | Reserved slugs + the on-disk test (§4.2) |
| A footer column silently disappears | A list keyed by content, two identical items | Key by position (§16) |
| A card is stuck at `opacity: 0` forever | A filtered item was unmounted and remounted past its one-shot reveal | Hide, never unmount (§16) |
| The preview shows the wrong copy until you type | First `postMessage` landed before the listener existed | The frame asks; the editor answers (§11.3) |
| The preview is a grey box | The iframe loaded before React attached `onLoad` | Look for the document's marker on mount (§11.3) |
| The editor is unusable on an old laptop | 29 preview frames each booting the framework | Stills with the scripts stripped (§11.2) |
| Every browser serves pre-deploy previews forever | The ETag was derived from a literal stamp | Process start time (§11.2) |
| Approving destroys someone else's edit | `after` applied without checking `before` | Stale is refused, never re-applied (§9.6) |
| A second editor's work vanishes | Two people staging the same target, one record | Locked to its author (§9.5) |
| The reorder arrows are dead for their own author | Disabled whenever any order change exists | Disable only when locked to *someone else* (§9.5) |
| A deactivated leaver keeps editing all day | The account was only checked at sign-in | Re-read the account every request (§8.3) |
| The whole page 500s | One malformed section blob | Drop the section, not the page (§5) |
| The layout changes for no visible reason | A container query on chrome the reader chose | No breakpoint at all (§11.4) |
| Tests flap after a build | Standalone output copied the tests; two runs raced | Pin the include to `src/**` (§15) |

---

## 20. Working agreement to carry over

- **Ask before scope creep.** A new page, a new dependency, a fifth CMS operation, an admin
  screen, a second language — all need a yes first.
- **Smallest change that works.** No refactors of working code, no renaming for taste, no
  premature extraction.
- **Surface blockers immediately.** Missing an asset, decision or credential? Say so in the
  same message — never invent a placeholder colour, font, photo or piece of copy and keep
  going.
- **Record assumptions in a decision log** rather than deciding silently. Say what you assumed
  and what changes if it is wrong. That log is the single most useful artefact this project
  produced.
- **Verify before claiming done.** Typecheck, lint, tests and a production build pass — or say
  plainly that they don't, and say what has not been looked at in a browser.
