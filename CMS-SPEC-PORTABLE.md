read the file that contain all the details of the cms, after reading it, rebuild the entire cms in this approch and make the relation of the cms with the   
  web without any mistakes

# Build this CMS

A complete specification for a section-based CMS for a marketing site, written to be
handed to an AI or a developer with no access to the original codebase. It describes an
architecture that has been built and is in production use, not a proposal.

Read §0 first. Then build in the order of §12.

---

## 0. What you are building, in one paragraph

A marketing website whose every visible band of the page is a **section**: a row in a
content store with a `type`, a `sort_order`, a `visible` flag and a `content` blob. Each
`type` maps to exactly one React component. Non-technical staff edit the site through a
small admin UI that **draws itself from a field schema** — there is no per-section form
code anywhere. Editors get five operations and no more: add a section, remove/hide a
section, reorder sections, change text, change a picture. Plus page lifecycle (create,
rename, publish, delete). Everything else — layout, colour, motion, breakpoints — is
owned by the design code and is not reachable from the editor.

**The single idea to preserve above all others:** the set of section types is a
TypeScript union, and four separate maps are typed as total `Record`s over that union.
Adding a type without adding it to all four is a compile error. That compiler
enforcement is the whole safety mechanism of this CMS. Never weaken it with `Partial`,
`as`, an index signature, or a runtime lookup with a fallback.

---

## 1. Non-negotiable principles

These are the rules that produced the design. Violating one produces a different, worse
CMS that looks the same for a week.

1. **One type, one component, one validator, one field schema, one registry entry.**
   Four total `Record`s over the same union. The compiler walks a developer to every
   place they must edit.
2. **The content store is one module.** Nothing above it knows whether content lives in
   JSON files, Postgres, or a git repo. Swapping storage is rewriting one file.
3. **The form engine knows nothing about any specific section.** It reads a field schema
   and draws inputs. A new section type becomes fully editable the moment it has a
   schema, with zero UI code written.
4. **Validate at the section boundary; degrade, never throw.** A malformed section drops
   itself and the rest of the page renders. This runs both on read (public site) and on
   write (admin), so a hand-edited file and a form submission obey identical rules.
5. **Server components by default.** `'use client'` only where interactivity genuinely
   requires it. The public site ships as little JavaScript as possible.
6. **The editor never sees a path, an ID, a JSON blob, or a component name.** It shows
   pictures to pick, destinations to choose, and the words the editor typed.
7. **Every write re-checks the session.** A server action is a public HTTP endpoint. The
   fact that the only button pointing at it sits behind a guarded layout proves nothing.
8. **Accessibility is an acceptance criterion, not polish.** Contrast, focus rings,
   labels, semantic headings, reduced-motion paths. In the editor too, not just the site.
9. **A design change does not propagate into the CMS.** Restyling a section stops at the
   site code. Only a change to the *content contract* — a field added, removed, renamed
   or retyped — touches the CMS. New shape → CMS. New look → no CMS.
10. **Ask before scope creep.** A sixth operation, a new dependency, an approval
    workflow, a second language — all need an explicit yes from the owner first.

---

## 2. Stack

| Concern | Choice | Why it is fixed |
|---|---|---|
| Framework | Next.js App Router, React 19, TypeScript strict | Server components, server actions, route-level code splitting |
| Styling | Tailwind CSS v4, tokens in `@theme` | One token file holds every raw colour and font |
| Content store | JSON files on disk, behind one module | Git-versioned, diffable, restorable, no server to provision. **See §11 for the production write-path problem — read it before you commit to this.** |
| Auth | HMAC-signed cookie, one shared password | No dependency, proportionate for a handful of editors |
| Media | Files under `public/`, listed by directory walk | Listing the directory *is* the library; no index to keep in step |
| Tests | Vitest | Content pipeline only — validators, schemas, store |
| Package manager | npm | — |

**Do not add a dependency without asking.** No UI kit, no CMS library, no form library,
no state manager, no ORM, no icon package. Every UI element in this spec is built from
plain HTML elements and Tailwind classes. Icons are hand-written inline SVG.

---

## 3. Repository layout

The source splits three ways, and the import aliases mirror the split so every import
states which side of the boundary it reaches for. A `@cms` import inside `web/`, or the
reverse, is the smell that the split is eroding.

```
content/
  pages/<slug>.json          The database. One file per page.
  shared/nav.json            Site-wide blocks — rendered on every page, owned by no page.

public/                      Every picture. Editors' uploads land in public/uploads/.

src/app/                     Routes ONLY. Thin files; substance lives in web/ and cms/.
  layout.tsx                 Root layout — fonts, tokens, globals.css
  page.tsx                   Home page (slug "home")
  [slug]/page.tsx            Every other page, served generically from the store
  admin/
    layout.tsx               The gate + the shell (sidebar). Guards everything below.
    loading.tsx              Instant skeleton — also what lets Next prefetch these routes
    page.tsx                 Dashboard
    new/page.tsx             Create a page
    nav/page.tsx             Edit the site-wide nav
    [slug]/page.tsx          A page's section list + add menu + page settings rail
    [slug]/[sectionId]/page.tsx   One section's edit screen
  preview/
    layout.tsx               Editor-only gate; 404 when signed out
    page.tsx                 Static preview — server-rendered, for the add menu
    live/page.tsx            Live preview — its own route so the menu doesn't pay for it

src/shared/                  The contract. Imported by both sides, owned by neither.
  content.ts                 SectionType, SectionContent, Section — the type contract
  registry.ts                type → React component
  SectionList.tsx            Renders validated sections in order

src/cms/                     The editor. Nothing here renders on the public site.
  store.ts                   Where content lives — the ONLY module that knows
  content.ts                 Validators. Every stored blob passes through before render
  fields.ts                  What each type exposes to an editor. Imports a TYPE and
                             nothing else — never a component.
  destinations.ts            Every place on the site a link can point
  media.ts                   The picture library + uploads
  preview.ts                 One-line excerpt of a section, for the list
  auth.ts                    Password gate, HMAC-signed cookie
  actions.ts                 Every write. Each one re-checks the session itself.
  ui/                        The admin's own components (see §8)

src/web/                     The public site.
  sections/                  One file per section type. 1:1 with the CMS `type`.
  primitives/                Token-bound atoms — Button, Section, Headline, PhoneFrame
  motion/                    'use client' animation wrappers
  styles/tokens.css          The only file containing a raw colour or font name
```

`tsconfig.json` paths:

```json
"paths": {
  "@/*":       ["./src/*"],
  "@web/*":    ["./src/web/*"],
  "@cms/*":    ["./src/cms/*"],
  "@shared/*": ["./src/shared/*"]
}
```

---

## 4. The type contract — `src/shared/content.ts`

This file is the spine. Both the site and the editor import it; neither owns it.

```ts
export type Cta      = { label: string; href: string };
export type MediaRef = { src: string; alt: string };

export type SectionType =
  | "nav"
  | "hero"
  | "feature_grid"
  | "stat_row"
  | "faq"
  | "cta_banner"
  | "footer"
  | "section_header"   // building blocks — see §5.3
  | "info_card"
  | "button_row";
  // …one entry per section the site can draw

export type SectionContent = {
  nav:  { links: Cta[] };
  hero: {
    eyebrow: string;
    headline: string;          // supports [[highlight]] and real newlines
    body: string;
    primaryCta: Cta;
    secondaryCta: Cta;
    image?: MediaRef;
  };
  feature_grid: {
    eyebrow: string;
    headline: string;
    features: { title: string; body: string }[];
    note?: string;
  };
  // …one entry per SectionType
};

export type Section<T extends SectionType = SectionType> = {
  id: string;
  type: T;
  sort_order: number;
  visible: boolean;
  content: SectionContent[T];
};
```

**Rules for writing `SectionContent` entries:**

- Every string an editor should be able to change is a field. Every string they should
  not (a legal notice hardcoded by compliance, a store URL that is one fact about the
  product) is **not** a field — put it in the component as a constant. Two app-store URLs
  belong in one primitive, not in per-section copy an editor can typo.
- Optional (`?`) means "the component renders sensibly without it".
- Fixed-arity tuples where the design depends on the count:
  `cards: [Card, Card]` for a two-card fan whose angles are hand-placed;
  `phones: [P] | [P, P] | [P, P, P]` where a choreography is generated from the count.
  A tuple is a promise to the component that it never has to check `length`.
- Editor-facing behaviour choices (`buttonHover: "fade" | "sweep"`) live here, in the
  contract, not in the component — so adding a value is a compile error in the
  component's class map and a to-do in the field schema.

### 4.1 Sealed vs composed

**Composed** (the default) — every string, picture and link is a field.

**Sealed** — the section exposes copy but never its internal layout, motion or timing.
Those are hardcoded in React and never decomposed into fields.

Both tests must pass to compose:

- If an editor changed this field, would the layout still be correct at every breakpoint
  with no designer looking at it? No → sealed.
- Does the motion depend on a fixed element count, order, or aspect ratio? Yes → sealed.

**"Sealed" means fixed structure, not one field.** A sealed scroll sequence may carry
real sentences for each of its stops — someone has to own that copy — but it never
exposes the pacing, the sides, or the angles. A sealed section is still an ordinary row:
editors add, remove, reorder and hide it; they just cannot reach inside it.

Mark it with `sealed: true` in the field schema. The editor shows a "Fixed layout" chip
and one sentence explaining it.

---

## 5. Adding a section type — the four-step rule

Every new type is **one commit touching exactly four places**, and steps 2–4 are compile
errors until they are done.

1. `src/web/sections/PricingCards.tsx` — a server component whose props are its content
   type. File name matches the type in PascalCase (`pricing_cards` → `PricingCards.tsx`).
2. `src/shared/content.ts` — add `'pricing_cards'` to `SectionType`, add its shape to
   `SectionContent`.
3. `src/shared/registry.ts` — add the entry.
4. `src/cms/fields.ts` (what an editor can edit, plus its starter content) **and**
   `src/cms/content.ts` (its validator).

All four maps are typed `{ [K in SectionType]: … }`, so step 2 alone will not compile.
**That is the enforcement mechanism. Never weaken it.**

### 5.1 The registry — `src/shared/registry.ts`

```ts
type SectionEntry<T extends SectionType> = {
  Component: ComponentType<{ content: SectionContent[T]; pad?: SectionPad }>;
  /** When two sections of this type sit next to each other, the second drops
      its top padding so the pair reads as one band. Declared, not hardcoded by
      position, so it survives reordering. */
  runsOn?: true;
  /** Documentation only: which palette mode this type is supposed to be.
      Does not drive rendering — each component owns its own background. */
  mode: PaletteMode;
};

export const SECTION_REGISTRY: { [K in SectionType]: SectionEntry<K> } = { … };
```

The registry is the **only** module that imports section components. `fields.ts` must
never import it — that is what keeps the editor's bundle free of the site's WebGL
canvases, scroll sequences and animation libraries.

### 5.2 The renderer — `src/shared/SectionList.tsx`

```tsx
export function SectionList({ sections }: { sections: Section[] }) {
  return sections.map((section, i) => {
    const entry = SECTION_REGISTRY[section.type];
    if (!entry) return null;              // belt to the compiler's braces
    const continuation = entry.runsOn && sections[i - 1]?.type === section.type;
    return (
      <Component
        key={section.id}
        // TS cannot correlate a mapped Record's value type with a union member
        // across two separate property reads. `never` is assignable to any prop
        // type — the narrow escape hatch, not a blanket `any`.
        content={section.content as never}
        pad={continuation ? "continuation" : undefined}
      />
    );
  });
}
```

### 5.3 Building blocks

Alongside the big bands, ship four to six **small, standalone section types** cut from
them: a text-stack header, a card grid, a row of buttons, a plain image band. These let
an editor compose a new page out of the site's own design vocabulary instead of asking
for a bespoke band. They are ordinary types in every respect.

### 5.4 Chrome sections: nav and footer

The navigation bar and the footer are **real section rows with real field schemas** — a
footer's legal text and links are exactly the sort of thing compliance edits — but they
are rendered *outside* the ordered stack: nav above `<main>`, footer below it as its own
`<footer>` landmark. They never appear in the page's section list.

The nav is stored once, site-wide (`content/shared/nav.json`), with its own edit screen.
The footer, if it appears on more than one page, should be shared the same way from the
start; leaving it as a per-page row means the same compliance-owned text lives in two
files and a wording change has to be made twice.

**One coupling the editor must be told about, in the field help text:** if the nav
highlights "the section you are reading" by walking its links top-down, the link list has
to stay in page order, and hiding a section does not remove its link. Say both in the
field's help string — the editor cannot discover it otherwise.

---

## 6. Validation — `src/cms/content.ts`

Every stored blob passes through `parseSection` before it reaches a component. It runs on
content coming out of the store **and** on anything the admin is about to save, so a
hand-edited file and a form submission obey identical rules.

```ts
export function parseSection(row: StoredSection): Section | null;
```

Returns `null` to drop the section. A dropped section never takes the page down.

**The policy for required vs. defaulted, applied consistently:**

- A field feeds an interactive element with no absence-guard in its component (a CTA's
  `href`, a card object the fan needs to exist) → **required**; missing or malformed
  drops the section.
- A field is the section's entire reason for existing and its component renders visibly
  broken with zero items (`stat_row.stats`, `faq.items`, a nav with no links) →
  **required non-empty**; an empty array drops the section rather than showing a bare
  band.
- Everything else — plain strings, arrays whose section still reads fine when empty, and
  every `MediaRef` (image call sites all tolerate an absent picture) → **defaults** to
  `""` / `[]` / `undefined`, and the section still renders.

Build it from small combinators, not a schema library:

```ts
function isObject(v: unknown): v is Json;
function str(v: unknown): string | null;                // non-empty or null
function optStr(v: unknown): string | undefined;
function cta(v: unknown): Cta | undefined;              // needs BOTH label and href
function media(v: unknown): MediaRef | undefined;       // needs src; alt may be ""
function arrOf<T>(v, item: (x) => T | undefined): T[];  // drops bad items, keeps good
```

`arrOf` is the workhorse: a wrong-typed item is dropped from an array **without** dropping
the section.

### 6.1 Migration by validator — the rescue pattern

**This is the most valuable habit in the whole file.** When a field's shape changes, the
validator keeps reading the old shape and lifts it into the new one. Nothing needs a
migration script, and content an editor saved last month never vanishes.

```ts
// `cards` used to be a single { title, body }. Read either.
const cards = Array.isArray(c.cards)
  ? arrOf(c.cards, card)
  : [card(c)].filter(Boolean);       // old single-card row → a list of one
```

Pin every rescue with a test named for what it protects: *"still reads a row saved when
it held ONE card — an editor's card must not vanish"*.

### 6.2 Numbers, clamps and defaults

A number arriving from a form may be a string, out of range, or absent. The validator
clamps; the input's `min`/`max` are a courtesy, not the rule. Read `"12"` and `12`
identically. Give absent a documented default. Give a meaningful zero its meaning
(`0` seconds = "never rotate on its own") and pull anything below a floor up to the floor
rather than rejecting it.

### 6.3 Fixed-arity content

Where the type is a tuple, the validator **always returns exactly that arity** — padding
with empties and trimming extras — so the component never tests the length. An empty slot
simply isn't drawn.

---

## 7. The store — `src/cms/store.ts`

The only module that knows where content lives. Everything above it goes through the
functions below, so moving to a database later means rewriting this module and nothing
else.

### 7.1 Shapes

```ts
export type StoredPage = {
  slug: string; title: string; description: string;
  published: boolean;
  sections: StoredSection[];      // raw, unvalidated, hidden ones included
};

export type RenderablePage = { …same fields; sections: Section[] };  // validated
```

### 7.2 The API

| Function | Purpose |
|---|---|
| `listPages()` | Every page, for the dashboard and sidebar |
| `getStoredPage(slug)` | Exactly as stored — hidden sections included, nothing validated. **This is what the admin edits.** |
| `getPage(slug)` | Ready to render: visible only, sorted, every section validated, broken ones dropped. **This is what the site reads.** |
| `checkSlug(slug)` | `null`, or why it is refused |
| `createPage(slug, title, description)` | Always unpublished and empty |
| `updatePageMeta(slug, {title, description})` | Slug is immovable |
| `setPagePublished(slug, published)` | |
| `deletePage(slug)` | Refuses `home` |
| `addSection(slug, type, content)` | Appends at the bottom, **hidden** |
| `updateSectionContent(slug, id, content)` | Replaces the blob wholesale |
| `setSectionVisible(slug, id, visible)` | |
| `moveSection(slug, id, "up" \| "down")` | |
| `deleteSection(slug, id)` | Permanent |
| `getStoredNav()` / `getNav()` / `updateNav()` / `setNavVisible()` | The site-wide block |

### 7.3 Five implementation details that are not optional

**(a) Atomic writes.** Fill a temp file, then `rename` it over the target. `rename` within
a directory is atomic on POSIX, so a reader sees either the old file or the complete new
one. A plain `writeFile` truncates first, and a crash or a read landing mid-write leaves
or observes a corrupt file — which is the whole page gone, not one section.

**(b) A serialised write queue.** Every mutation is a read-modify-write of an entire page
file. Without serialisation, two overlapping saves both read the same starting document
and the second wins wholesale: hiding section A while saving section B silently reverts
one of them. Toggling two sections quickly is enough to trigger it.

```ts
let writeQueue: Promise<unknown> = Promise.resolve();

function serialise<T>(job: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(job, job);
  writeQueue = run.then(() => undefined, () => undefined);  // one failure can't wedge it
  return run;
}
```

A promise chain rather than a real lock: single Node process, so this is all the mutual
exclusion there is to have. It does not protect against a second process editing the
files — nothing here can, and the atomic rename is what keeps that case from corrupting
anything. **Test it**: fire several concurrent saves and assert every change survives.

**(c) Uniqueness re-checked *inside* the queue.** Two editors adding the same slug at once
would both pass a check made outside it, and the second write would silently replace the
first page.

**(d) Path safety.** A slug is a single path segment, always. `path.basename(slug)` before
it reaches the filesystem, on read *and* on delete. Test that a crafted slug cannot escape
the content directory.

**(e) Human-readable output.** `JSON.stringify(data, null, 2)` plus a trailing newline, so
a git diff of one edit shows the changed line and nothing else.

### 7.4 Reserved slugs

A page named after a real route is a page that can never be reached, because static route
segments resolve before dynamic ones. Refuse the name up front — the alternative is a page
that looks saved and cannot be opened.

```ts
const RESERVED = new Set([
  "admin", "api", "_next", "static", "preview",  // the PUBLIC route would never render
  "new", "nav",                                  // the EDITOR route would never open
]);
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;   // max 60 chars
```

`home` is the root route (`/`, never `/home`) and always exists. It cannot be created or
deleted — a route with no content file renders a 404 where the front page should be.
Taking it off the site is what `published` is for.

### 7.5 Two invariants worth stating out loud

- **A new page is born unpublished and empty.** A slug is a public URL; naming a page must
  not publish one in the same click.
- **A new section is born hidden**, with its type's example content already in it. So the
  editor replaces placeholder words rather than filling a blank form, and placeholder
  words can never reach the live site on their own.

---

## 8. The field schema — `src/cms/fields.ts`

This is the description the admin UI reads to draw a form. **Every input on every edit
screen comes from here.** A section's editable surface is declared once, in one place.

**It imports a type and nothing else. Never a component, never the registry.** That is
what keeps the editor's bundle free of the site's heavy code.

### 8.1 Field kinds

```ts
export type Field =
  | { id; label; kind: "text";     help? }        // single-line string
  | { id; label; kind: "textarea"; help? }        // real newlines are line breaks
  | { id; label; kind: "image";    help? }        // { src, alt } — picker, never a path
  | { id; label; kind: "link";     help? }        // { label, href } — href gets the picker
  | { id; label; kind: "href";     help? }        // a bare target as one string
  | { id; label; kind: "strings";  help? }        // a plain list of strings
  | { id; label; kind: "toggle";   help? }        // boolean
  | { id; label; kind: "number";   min?; max?; unit?; help? }
  | { id; label; kind: "select";   options: string[]; help? }
  | { id; label; kind: "group";    fields: Field[]; help? }        // nested object
  | { id; label; kind: "list";     itemLabel; fields: Field[]; min?; max?; help? };
```

`group` and `list` nest arbitrarily — a footer of columns each holding their own links is
a `list` of `group`s containing a `list`. The form engine handles it with no extra code.

`min`/`max` on a list pin the length where the design depends on it: a sealed three-phone
composition cannot take a fourth. The Remove button disables at `min`, Add disables at
`max`.

### 8.2 Section metadata

```ts
export type SectionMeta<T extends SectionType = SectionType> = {
  label: string;          // what an editor sees, instead of `feature_grid`
  description: string;    // one line, so a stranger can identify it
  category: SectionCategory;   // which shelf of the add menu
  anchor?: string;        // the #anchor this section can be linked to
  sealed?: boolean;
  noLivePreview?: boolean;   // scroll sequences that can't render in a fixed iframe
  previewImage?: string;     // a static screenshot to show instead
  starter: SectionContent[T];   // REQUIRED — see below
  fields: Field[];
};

export const SECTION_FIELDS: { [K in SectionType]: SectionMeta<K> } = { … };
```

**`starter` is required, and it does two jobs.** It is what a freshly added section's
content starts as, so a new block renders immediately; and the add menu previews a type by
rendering this content with the real component, so a type without one would be an empty
card. Requiring it is the same compile-time guarantee the rest of the file gives: **a new
section type does not build until it has an example of itself.**

**`anchor` mirrors the `id=` its component renders.** It has to be mirrored rather than
read, because this file may not import a component. **Write a test that reads the
component source and fails if the mirror drifts** — then break it deliberately once to
confirm the test catches it.

### 8.3 The add menu's shelves

```ts
export type SectionCategory =
  | "Building blocks" | "Content" | "Lists & grids" | "Conversion & closing"
  | "Site-wide";      // never shown in the add menu — nav is not addable

export const SECTION_CATEGORY_ORDER = [ …the four addable ones… ];

const NOT_ADDABLE = new Set<SectionType>(["nav"]);
export const SECTION_CHOICES = (Object.keys(SECTION_FIELDS) as SectionType[])
  .filter((type) => !NOT_ADDABLE.has(type))
  .map((type) => ({ type, ...pick(SECTION_FIELDS[type]) }));
```

### 8.4 Help text is where the couplings live

Anything an editor cannot discover by looking goes in a `help` string, in their language:

> "Wrap one phrase in `[[double brackets]]` to colour it green. Press Enter to control
> where the line breaks."

> "A button needs both its text and its target before it appears."

> "Keep these in the same order as the sections down the page: the bar highlights the link
> whose section you are reading, and it works that out by walking this list from the top."

---

## 9. The admin UI

### 9.1 The gate and the shell — `src/app/admin/layout.tsx`

Everything under `/admin` renders inside this, so a page added later is guarded without
having to remember to check.

Three states:

1. **No `ADMIN_PASSWORD` set** → "Editor is switched off", with the fix. A missing env var
   must never be a way in.
2. **Not signed in** → the sign-in card.
3. **Signed in** → a sidebar (every destination, always on screen, with a "you are here"
   state) beside the working area.

```ts
export const dynamic = "force-dynamic";                 // never cache an editor screen
export const metadata = { robots: { index: false, follow: false } };
```

The sidebar's data is read here, in a server component, and handed to a client sidebar as
plain props; the sidebar is a client component only for `usePathname`. It lists pages by
**how many sections they hold, biggest first**, with the title as a tiebreak — the
filesystem's order is arbitrary and differs between machines.

**Width is each screen's own call, not the shell's.** Most screens cap themselves at a
reading column (`ADMIN_COLUMN`, ~1120px); the page editor does not, because its settings
rail belongs against the right edge of the window.

Add `src/app/admin/loading.tsx` with an instant skeleton. It is also what lets Next
prefetch a dynamic route at all.

### 9.2 Auth — `src/cms/auth.ts`

One shared password in `ADMIN_PASSWORD`, exchanged for a signed, httpOnly cookie. No auth
library, no user table, no reset flow.

```ts
function signingKey(password: string) {                   // derived FROM the password,
  return createHmac("sha256", password)                   // so changing it invalidates
    .update("cms-session-v1").digest();                   // every existing session
}
const token = `${expiry}.${hmac(signingKey, String(expiry))}`;
```

Cookie: `httpOnly`, `sameSite: "lax"`, `secure` in production, 8-hour max-age. Compare
with `timingSafeEqual` after a length check.

**Say this out loud to whoever owns the project:** there is no per-editor identity, so
attribution is impossible and the audit trail is git history alone. It is proportionate
for marketing copy and nothing more. Never put customer data behind it.

### 9.3 Every write is a server action — `src/cms/actions.ts`

```ts
async function assertSignedIn() {
  if (!(await isSignedIn())) redirect("/admin");
}
```

Called at the top of **every** action. Then the write, then revalidation:

```ts
function refresh(slug: string) {
  revalidatePath("/", "layout");        // the public site
  revalidatePath(`/admin/${slug}`);     // the admin views
}
```

**Two actions deliberately return state instead of redirecting**, and the reason matters:

- **Sign-in.** The form is rendered by the admin *layout*, and a layout cannot read search
  params — a `?error=1` redirect lands on a screen with nothing able to display it, so a
  mistyped password just reloads the form in silence. Use `useActionState`.
- **Create page.** The form has to say what was wrong with the slug, next to the slug
  field. Map each `SlugProblem` to a sentence in the editor's language:

  > `shape` → "A web address can only use lowercase letters, numbers and hyphens — like
  > offers or help-centre."
  > `reserved` → "That address is used by the site itself. Pick another word."

- **Upload** is the third odd one out: it returns a value because the picker is a live
  control inside a form holding unsaved edits. Navigating would throw them away. It
  **never throws** — an editor who just picked a 40MB photo needs a sentence, not a
  crashed form with their other work gone.

### 9.4 The form engine — `src/cms/ui/SectionForm.tsx`

The single most important UI file. It draws the edit form for one section from its field
schema and nothing else. **No per-section-type form code exists anywhere.**

**Architecture:**

- The whole section's content is held in one `useState` object and submitted as JSON in a
  single hidden input. That keeps arbitrarily nested lists working without inventing a
  form-encoding scheme, and the server action receives exactly the shape the validator
  expects.
- Path-based get/set (`["features", 2, "title"]`) with immutable updates. ~30 lines.
- A `blank(fields)` helper builds an empty list item shaped by the item's own fields.
- **No field input carries a `name`.** Everything flows through state into that one hidden
  input. This is what lets the ON/OFF switches sit *outside* the `<form>` element while
  still sharing its state, and lets a server-rendered delete zone keep its own `<form>`
  without nesting forms — which HTML forbids.
- `action` is a prop, so the same form saves the site-wide nav by posting elsewhere.
- `dirty` is `JSON.stringify(value) !== JSON.stringify(initial)` — exactly the
  serialisation the form submits, so "Unsaved changes" can never disagree with what saving
  would do.

**Layout — two columns, and the split is semantic:**

- **Left:** the live preview, then words, pictures and lists.
- **Right:** a sticky rail — a "This block" facts card (showing/hidden, position `3 of 11`,
  its reference id), then **every top-level toggle, select and number** under a "Settings"
  heading, then the delete zone.

A "setting" is a control that picks *how* the block behaves, as opposed to the content it
shows. Grouping them means an editor writing copy is never interrupted by a "cards across"
dropdown. **Only top-level ones move** — a toggle inside a list item belongs to that item
and stays beside its siblings, or it is torn away from the card it describes.

**The save bar is sticky to the bottom of the viewport**, so saving never means scrolling
to find the button. It carries the dirty indicator with `aria-live="polite"`.

### 9.5 The image picker — `src/cms/ui/ImagePicker.tsx`

**There is no path field.** Editors do not know what a path is, and typing one is the only
thing in this CMS that fails silently — a mistyped path renders a broken image on the live
site with nothing to say so. You either pick a picture already on the site or send one
from your computer, and the path is filled in for you.

- Opens **in place, not in a modal**. A dialog would need a focus trap, an escape handler
  and a scroll lock to be accessible, and buys nothing: this is a field inside a form, not
  an interruption to it.
- Thumbnails grouped by folder, with file name and size.
- Alt text stays typed, because nothing can generate it. Never derive it from a filename.
  Empty alt is valid — that is a decorative image.
- A picture uploaded in one field appears in every other field's picker immediately, before
  any save or reload: the library is held in the form's state as well as taken as a prop.

### 9.6 The destination picker — `src/cms/ui/DestinationInput.tsx` + `destinations.ts`

Editors should never have to remember that the features band answers to `#features`.

`listDestinations()` builds the list **from the content itself** — the pages that exist and
the sections actually on them — so a page created five minutes ago is offered and a deleted
section stops being. Nothing is a hardcoded list of URLs.

```ts
type Destination = {
  href: string; label: string;
  group: "Pages" | "Sections";
  offline?: boolean;      // unpublished page, or hidden section
};
```

Anchors are **page-absolute** (`/#features`, never a bare `#features`) — the nav is
site-wide, so a bare hash scrolls nowhere from another page.

The control is **two things, not one**: a free-text box beside a dropdown.

> A link's target is two different jobs — "point at one of my own pages" (a choice from a
> known list) and "point at an external address" (free text) — and the pair says so
> plainly. A single fuzzy-matching box would have to guess which is happening, and a bare
> dropdown would make an external URL impossible.

**The dropdown is an action, not a state**: it snaps back to its placeholder after filling
the box, because what the link points at is the box's value. Leaving it showing the last
pick would claim the two are bound together, which the next keystroke would make a lie.

Under the box, one line saying what the current value resolves to — so a typo is visible
before saving rather than after clicking the link on the live site:

> "Goes to Offers (/offers)." · "An address on another site." · "Empty — this link will not
> appear." · "Not a page or section on this site — check the spelling, or leave it if the
> page is coming later."

Offline destinations are still offered, but labelled `— not live yet`.

### 9.7 The media library — `src/cms/media.ts`

A recursive walk of `public/`, filtered to image extensions. **Listing the directory *is*
listing the library** — there is no index to keep in step with the files. A component's
`src` is the path the browser asks for.

Uploads land in `public/uploads/`, kept apart from brand artwork that is not an editor's to
overwrite. Same temp-then-rename discipline as the store.

```ts
export function safeFileName(name: string): string {
  const base = path.basename(name);        // "../../etc/passwd" loses its directories
  // …then everything that is not a letter, digit or dash goes, so the result cannot
  // contain a separator, a dot segment, or a character needing URL-escaping
}
```

Collisions get a number, never an overwrite — every phone screenshot anyone exports is
called `screenshot.png`, and overwriting one silently changes some other section's picture.
Cap uploads (8MB is generous for a marketing page) and return a sentence, never an
exception.

### 9.8 The dashboard and the page editor

**Dashboard** (`/admin`) — the whole site at a glance: page count, total sections, and
**hidden sections**. That last number is the editor's health check; if it is not what they
expect, something is off before they open a page. Then one card per page, and a card for
the site-wide nav.

**Page editor** (`/admin/[slug]`) — two columns: **the page's contents on the left, the
page itself on the right.**

*Left — the section list*, top to bottom in the order they appear on the site. Each row:

- Position number (`01`, `02`) — how editors relate this list to what they see when they
  scroll the site.
- The type's friendly label, plus chips: `Hidden`, `Fixed layout`, `Not appearing`.
- **The section's own words**, quoted from its content. Fifteen rows labelled only
  "Feature grid, Feature grid" are indistinguishable to someone who thinks in headlines,
  not component names. See §9.9.
- The type's one-line description.
- Controls: ↑ ↓, Hide/Show, Edit.

**Run the same validator here that the site runs.** A section can be "Showing" and still
not appear, because the validator dropped it. That rescue is silent by design on the public
site and was silent here too, which is the wrong place for it — the editor saw "Showing",
the page showed nothing, and there was no way to tell why. Flag it as **"Not appearing"**
with a sentence: *"This section is switched on but does not appear on the site, because
something it needs is missing or empty. Open Edit and fill in every field, then save — it
will come back on its own."* Only flag it when the editor believes it is live; a hidden
section that also fails validation is not a surprise to anyone.

A hidden section's card turns a warning tint — **not dimmed**. Dimming pushes muted text
below its contrast floor, and a hidden section still has to be readable to be edited.

*Below the list — the add menu*, shelved by category, each choice a **real rendered
preview** of the section it would add (§10).

*Right — a sticky rail that scrolls inside itself*: name, description, address, the publish
switch, and the delete zone. Those four are about the page as a whole rather than any block
on it, and they used to sit under the add menu — the one place nobody scrolls to. Sticky
means the publish switch stays reachable from anywhere in a fifteen-section list. On a
narrow screen it stacks underneath, which is why nothing on the left says "on the right".

**Deleting a page cannot tell you which links pointed at it.** Say so in the confirmation.

### 9.9 Section excerpts — `src/cms/preview.ts`

```ts
export function sectionExcerpt(content: unknown, maxLength = 90): string | null;
```

A depth-first search for the most telling string. Prefer keys in order
(`headline`, `title`, `quote`, `question`, `body`, `label`); skip mechanical ones
(`src`, `href`, `alt`, `tone`, `id`, `type`). Strip highlight markers and collapse
whitespace — those are typography, not words. Truncate with an ellipsis.

**Best-effort by design, on the RAW blob, not the validated one** — the list must describe
broken sections too, and that is exactly when an editor most needs to recognise one.

### 9.10 The editor's own visual vocabulary — `src/cms/ui/parts.tsx`

Deliberately tiny. **A vocabulary, not a component library.** A `Chip` and a
`StatusBanner`, four tones:

| Tone | Meaning |
|---|---|
| success/green | live, saved, showing |
| warning/orange | hidden, broken, destructive |
| info/blue | a fact — sealed layout, site-wide |
| neutral | a plain count or label |

**Meaning is carried by colour *and* wording together, never colour alone.** A hidden
section says "Hidden"; it is not just red.

`StatusBanner`'s `role` follows its tone: an error interrupts (`role="alert"`), a
confirmation does not (`role="status"`).

Icons are hand-written inline SVG in one `icons.tsx`. No icon package.

---

## 10. Live previews

**Editors preview sections by rendering them for real.** No hand-drawn sketches — an
abstract sketch of a type drifts from the design the moment anyone restyles anything, and
keeping it in step doubles the cost of every visual tweak. A real preview cannot drift.

Two places:
1. **The add menu** — every card shows the section it would add, rendered from its
   `starter`.
2. **The edit screen** — a live block above the form that redraws as you type, unsaved
   included.

### 10.1 Why an iframe

Both load a preview route in an `<iframe>` at a **fixed 1280px logical width**, scaled down
with a CSS transform.

- **Isolation.** Sections own fixed-position motion, scroll behaviour and, in one case, a
  WebGL canvas. Rendered into the admin page those would set CSS variables on the editor's
  own document and pin things over the editor's own scroll. In a frame they can only reach
  their own viewport.
- **Fidelity.** The frame gets the root layout and nothing else, so a section renders
  against the same fonts, tokens and reset the public site gives it.
- **Desktop width, scaled** — so the editor sees a small photograph of the real band with
  the right proportions and type scale, not a phone-width version, which is a different
  design.

The preview route sits **outside `/admin`** so the frame carries no editor chrome, but is
still editor-only: signed out it is a **404**, like any other unknown path, rather than a
page announcing that it exists. `preview` therefore joins the reserved slugs.

### 10.2 Two routes, not one — this is the whole performance story

A route is Next's unit of code splitting.

- **`/preview`** — a **server component**. The section is rendered to HTML on the server
  and only the client pieces it actually contains reach the browser, which for most types
  is nothing at all. This is what the add menu loads, once per card.
- **`/preview/live`** — its own route, which brings the section components into the browser
  so it can redraw as the editor types. There is exactly one per edit screen.

Sharing one route made every card in the add menu download and boot the whole site to draw
a picture.

**What was tried and did not work, so don't:**
- A `Cache-Control` header on the preview route — Next's own `no-store` for a
  cookie-reading route wins.
- Per-type lazy component loading — Next keeps every client reference reachable from a
  route in that route's chunk group, so all types measured byte-identical. The floor is the
  framework runtime each frame boots (~430KB); that is what an iframe costs.

### 10.3 The frame component

- **Scale is measured, not assumed** — a `ResizeObserver` on the wrapper divided by 1280,
  so the same component works in a 240px menu card and an 800px panel.
- **Content arrives by `postMessage`**, origin-checked both ways. `content === undefined`
  means "send nothing, keep what you opened with" — the menu's case, which is why the menu
  costs no messages at all.
- **Height, two modes.** The add menu passes a fixed `frameHeight` and the box is sized by
  `aspect-ratio`, which the browser resolves from its own width during the **first layout**
  — before any measuring, loading or JavaScript. That is what stops the shake: a card whose
  height arrives late shoves every card below it down the page, and fourteen of them
  arriving one after another is exactly what it looks like. The edit screen's single panel
  follows the section's real height, reported back by the frame, with a **±8px deadband** to
  ignore the sub-pixel chatter a ResizeObserver produces as pictures and fonts land.
- **Load a screen and a half early.** `IntersectionObserver` with `rootMargin: 1200px`, not
  native `loading="lazy"` — which waits until a frame is almost in view, so you scroll into
  a row of empty boxes and watch them fill. Still not eager: a frame never scrolled to is
  never loaded.
- **A pulse stands in** until the frame has drawn, *behind* the frame rather than swapped
  for it, so nothing moves when the real thing arrives.
- `pointer-events: none`, `tabIndex={-1}`, `aria-hidden`. Nothing in a preview should be
  usable: a click on a link inside it would navigate the frame away from the thing being
  previewed.

### 10.4 An honest preview

Everything renders through `parseSection` — the same validator the site runs — so **a block
that would not appear on the page does not appear in its preview either.** An honest
preview is worth more than a flattering one. When the content does not validate, show a
plain "nothing to show yet" panel that says why.

### 10.5 Where a preview does not fit

- **Scroll sequences** that pin themselves and span multiple viewport heights cannot be
  previewed in a fixed iframe. Set `noLivePreview: true` and `previewImage` to a static
  screenshot.
- **The navigation bar** floats over whatever page it is on; previewed alone it is a strip
  of links over an empty box. Make the form's `type` prop optional and omit it there.

---

## 11. ⚠️ The production write path — decide this on day one

**JSON files on disk need a writable filesystem. Serverless runtimes (Vercel, Netlify
Functions, Cloudflare Workers) do not have one.** Reads work everywhere, so the site
renders fine; **saving does not**. Uploads are worse: even where the disk is writable,
`public/` is served from the build output, so a file written at runtime would not be
served at all.

This will pass every local test and fail in production, and it is the single most likely
way this build goes wrong.

Pick one **before** writing `store.ts`:

| Option | What changes | Trade-off |
|---|---|---|
| **A. Node server** (Fly, Railway, a VM, Docker) | Nothing. The spec as written works. | You own a server and its disk backups. |
| **B. Postgres / SQLite** behind the same six functions | Rewrite `store.ts` only. Media goes to S3/R2/Supabase Storage; `media.ts` lists a bucket instead of a directory. | Loses the git-diffable content history. Needs a database host. |
| **C. Commit to git** — writes push to the repo, the platform redeploys | Rewrite `store.ts` to use the host's API. | Keeps history; saves take a deploy cycle (~30s) to appear. |

**If you deploy serverless, do B or C.** Note that the store's API was designed so all
three are the same file, and nothing above it changes.

Related: with option B or C, the write queue in §7.3(b) is no longer sufficient — a real
database gives you transactions, and a git-backed store needs conflict handling. Say which
you are relying on.

---

## 12. Build order

Each step is independently verifiable. Do not start the next until the current one is
checked off.

1. **Decide the production write path (§11).** Everything else assumes an answer.
2. **Tokens.** Extract the brand's colours, type scale and spacing into one file — the only
   file in the repo allowed to hold a raw hex value or font name. A hardcoded colour
   anywhere else is a bug.
3. **`src/shared/content.ts`** — `SectionType`, `SectionContent`, `Section`. Start with
   three or four types; the compiler will keep you honest as you add more.
4. **One section component end to end**: component → registry → validator → field schema.
   Prove the four-step flow before there are twenty types to redo.
5. **`store.ts`** — atomic writes, the serialised queue, path safety, reserved slugs.
   **Write its tests as you go**, including the concurrent-saves test.
6. **`content.ts` validators + tests.** `content = {}` must never throw for any registered
   type. Test that before you trust anything.
7. **Public rendering** — `SectionList`, the home route, the generic `[slug]` route.
8. **`auth.ts` + the admin gate.** Verify it is off, not open, with no password set.
9. **`fields.ts` + `SectionForm`.** The moment this works, every remaining section type is
   editable for free.
10. **The page editor screen** — list, reorder, hide, add menu, page settings rail.
11. **`media.ts` + `ImagePicker`.** Then `destinations.ts` + `DestinationInput`.
12. **Page lifecycle** — create, rename, publish, delete, with the slug rules.
13. **Previews** — static route first, then the live route, then the frame component.
14. **The remaining section types**, one at a time, each meeting §14.
15. **The editor runbook (§15)**, walked through live with a real editor.

**Step 8 is the one that proves the whole thing works. Get to it early.**

---

## 13. Tests

`npm test` covers the content pipeline and nothing else. No component snapshots, no e2e, no
visual regression. Vitest.

**Structural tests — these are the ones that stop the architecture rotting:**

- Every `SectionType` has a registry entry, a validator, and a field schema. (Catches drift
  the compiler would catch, but reports it in the editor's language.)
- **Every declared `anchor` matches the `id` its component actually renders** — read the
  component source. Break it once deliberately to confirm the test catches it.
- Every `starter` survives its own validator — so no section can be born "Not appearing".
- Every option a `select` offers survives validation — the form must never offer a value
  the validator discards.
- No duplicate field ids within a section.
- Every stored section in every content file survives validation — nothing is silently
  dropped from the real site.

**Validator behaviour tests:**

- `content = {}` never throws, for every registered type.
- A section with no required fields renders a sensible subset from `{}`.
- Non-object content degrades rather than throwing.
- A wrong-typed item is dropped from an array **without** dropping the section.
- Every rescue in §6.1 — named for what it protects.
- Fixed-arity content always comes back at the right arity.
- Identical items in a list all survive (see §16, the key-collision bug).

**Store tests:**

- Sections come back in `sort_order`; hidden ones are kept in storage but never rendered.
- Section ids are unique — the admin addresses sections by id.
- A crafted slug cannot escape the content directory, on read or on delete.
- Concurrent saves: several land at once and none is lost.
- The full page lifecycle: created offline and empty, then published, renamed, deleted.
- `home` is never deletable.

---

## 14. Definition of done for a section

1. Renders entirely from a content row — no hardcoded copy, images or links (sealed
   components excepted, §4.1).
2. Degrades when content is missing: absent optional fields, missing image, empty array,
   `content = {}` → renders a sensible subset or nothing, **never throws**.
3. Responsive and correct at 375 / 768 / 1440.
4. Accessible: contrast ratios met, keyboard reachable, visible focus ring, semantic
   heading levels with no skips, real alt text.
5. Reduced-motion safe: `prefers-reduced-motion: reduce` shows the final state immediately,
   no motion.
6. Tokens only — zero raw hex values, zero arbitrary type sizes.
7. Has a `starter`, a `description`, a `category`, and an `anchor` if its component sets an
   `id`.
8. `npm run build` and `npm run typecheck` pass.

---

## 15. The editor runbook — hand this to the staff

Write this in the editor's own language, with no component names, no paths and no JSON. It
should cover:

- **Signing in**, and what to do when the password does not work.
- **The dashboard**: what the numbers mean, especially "hidden".
- **Opening a page** and reading its section list.
- **The four things you can do to a block**: change its words, change its pictures, move it
  up or down, hide it. And that hiding deletes nothing.
- **Adding a block**: it arrives at the bottom, hidden, with example words in it. Make it
  yours, then switch it on.
- **"Not appearing"**: what it means and how to fix it.
- **Pictures**: pick one that is already on the site, or send one from your computer. Alt
  text — one sentence on what it is for and why it is never optional for a meaningful
  image.
- **Links**: pick a destination rather than typing one; what "not live yet" means.
- **Creating a page**: it starts offline. Publishing is a separate, deliberate click.
- **Deleting**: what is permanent, and that links pointing at a deleted page will not be
  found for you.
- **The navigation bar**: one edit changes every page. Keep it in page order.
- **What you cannot change**, and who to ask: colours, layout, animation, anything inside a
  "Fixed layout" block.

---

## 16. Bugs this architecture will hand you — fix them before they ship

Every one of these was found in production in the original build. They are cheap to
prevent and expensive to diagnose.

**1. React keys collide on placeholder content.** A list keyed by `title` or `label`
renders one item and drops the rest the moment two items are un-named — and every item an
editor has added but not yet written is `"Button text"`. It looks exactly like "only the
first one appears". **Key by position.** Test that six identical items survive.

**2. A validator that silently drops half-filled items looks like a bug.** If a button
needs both its text and its target, say so in the field help — otherwise the editor fills
one, saves, and the button vanishes with no explanation.

**3. Hover and keyboard focus sharing one piece of state.** Clicking a link focuses it and
then immediately blurs it (the browser moves focus to the fragment), so an `onBlur` throws
away a hover the pointer is still holding. Keep pointer state and focus state separate; a
blur only ends a focus.

**4. A nav marker that reads scroll position during a smooth scroll.** It is right while
reading and wrong for the ~1.4s the page is travelling, reporting every section it crosses.
A click should **commit** its destination and hold measurement until the page arrives;
scrolling by hand cancels both.

**5. A `w-fit` bar that animates its own contents' size.** Condensing by `font-size` and
`gap` re-typesets every label at fractional sizes and re-lays-out the row, so the bar sheds
width and drifts sideways — a shudder on every click. **Condense by height only.** Anything
that changes the size of what is inside will bring it back.

**6. CSS specificity beating a gated rule.** `.thing[data-x="1"] { opacity: 1 }` always
beats `.thing { opacity: var(--gated) }`, so the gate never fires and nobody notices for
months. Read real computed values when verifying animation, not the source.

**7. A bare `z-index` swap reads as a teleport.** If two stacked things exchange depth,
move them — one forward, one back — and hide the instant of restacking inside the movement.
When two levels tie, DOM order decides, which is a bug: use three levels.

**8. Horizontal scroll at 375px.** Check `document.scrollWidth` against the viewport at
your narrowest breakpoint. It is usually one chip or one link overflowing, and it is
invisible on a laptop.

**9. A section that is "Showing" but does not render.** Covered in §9.8 — surface it in the
editor. This is the single most confusing failure mode in the whole system.

---

## 17. Decision log — keep one

There is no PRD. **Record assumptions in a table rather than deciding silently.** When you
make a call to keep moving, add a row saying what you assumed and what changes if it is
wrong. Status of each: Open / Assumed / Answered / Deviation.

The categories that always come up:

- **Scope**: page inventory, languages at launch (this one sets the URL structure — decide
  it before writing a single route), analytics.
- **Missing input**: brand assets, photography, real copy, real statistics, legal and
  compliance text, production domain and DNS.
- **Deviations from the brand book**, with the measurement that forced them — "the comp
  specifies 13px at 55% opacity, which measures 2.68:1 against a 4.5:1 requirement, so
  accessibility won."
- **Design decisions the brand book does not cover** — corner radii, device treatment,
  section transitions. These need a designer's sign-off and re-checking if a real design
  file arrives.
- **Architecture calls needing a yes**: the admin UI itself, a test runner, an animation
  library, a shared footer, side-by-side sections.
- **Placeholder content that must not ship**: invented statistics, fabricated articles,
  unapproved offers, AI-generated artwork that contradicts the brand. Flag each as a
  compliance risk, in writing, the day you write it.

**Never invent brand.** If it is not in the supplied assets, it does not ship. Missing an
asset, a decision or a credential? Say so the same day — never invent a placeholder colour,
font, photo or piece of copy and keep going.
