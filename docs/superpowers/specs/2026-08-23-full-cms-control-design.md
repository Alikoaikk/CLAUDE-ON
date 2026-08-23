# Full CMS control of the Claude-ON site — design

**Date:** 2026-08-23
**Branch:** `feat/block-library`
**Status:** approved, in execution

## Goal

Every page of the Claude-ON site is served from `content/`, and every word,
picture, block and block order on it is reachable from `/admin`. The retired
Notion mirror is deleted. The design of the sections is one system rather than
fifteen accumulated ones. The CMS gains global site settings and per-page
SEO/nav control.

Two exclusions, deliberate:

- `/login` and `/profile` stay code-owned. They are auth UI wired to Supabase,
  not content.
- `/admin/**` and `/preview` stay code-owned. They are the editor.

## Where we start

- 28 section types, all four Records complete, 299 tests green, lint and
  typecheck clean. The 13-type block library (`_kit.tsx`, `_tokens.ts`) landed
  but is uncommitted.
- CMS owns `/`, `/:slug`, nav and footer. Six page files, three of which are
  near-empty stubs and two of which are scratch.
- Code owns `/claude-code`, `/claude-code/:slug` (11 lessons),
  `/claude-code/init`, `/claude-code/models/:model`, `/claude-design`. They read
  `src/data/generated.json` through `src/data/content.ts` and
  `src/data/subpages.ts`.
- `progressModules` (Supabase module ids) derives from `knowledgeCards` +
  `codeSections` in that mirror. **Module ids equal today's slugs and must not
  change**, or every user loses their recorded progress.

## The approach

Chosen: **page layouts + block conversion**. Bespoke pages become ordinary CMS
pages whose choreographed parts are new *sealed* section types. Rejected:
feeding the existing bespoke components from CMS content (editors could change
words but not structure — not full control); keeping lesson bodies as one
opaque `rich_text` each (kept only as a per-page fallback if a converted page
looks worse than today).

### Routing without nested slugs

The store is one file per slug. Rather than teach it path segments, a page gains
a `parent` property:

- a page with `parent: "claude-code"` is served at `/claude-code/<slug>` and is
  **skipped** by the top-level `/:slug` route;
- a page without one is served at `/<slug>` as today;
- `parent` also supplies the breadcrumb.

URLs are therefore unchanged by the migration. A test pins both halves of the
rule.

### New page properties

Each becomes a card in the page editor's right-hand rail, matching how the
section editor already groups row properties.

| Property | Meaning | Stored |
|---|---|---|
| `layout` | `site` (nav + sections + footer) or `lesson` (SubpageLayout chrome) | absence = `site` |
| `parent` | breadcrumb + route parent slug | absence = top level |
| `icon` | the lesson header glyph | absence = none |
| `progressId` | Supabase module id; absence = not tracked | absence = untracked |
| `showToc` | the "On this page" rail on a lesson | absence = off |
| `metaTitle` | overrides `title` in `<title>` and OG | absence = use `title` |
| `socialImage` | OG/Twitter image | absence = site default |
| `inNav` | offer this page in the site nav | absence = off |
| `navLabel` | its words in the nav | absence = use `title` |
| `navOrder` | its position in the nav | absence = end |

Defaults stay stored as absence, as everywhere else in this CMS.

### Global site settings

`content/shared/settings.json`, a new store file with its own field schema and
validator — **not** a section type, because a section type must have a
component and settings render nothing. The existing `SectionForm` renders an
arbitrary field list, so `/admin/settings` is a screen with no new form code.

Holds: site title, default meta description, favicon, default social image,
accent token, and the footer/nav defaults that are currently hardcoded in
`index.html`.

### Six new sealed section types (28 → 34)

| Type | Replaces | Why sealed |
|---|---|---|
| `learning_path` | the phased curriculum rail on `/claude-code` | zig-zag layout + per-lesson progress tick |
| `progress_summary` | the hub's "N of M done" bar | reads Supabase, not content |
| `checklist` | `InstallationInitPage`'s tracked steps | per-item completion is state, not copy |
| `model_lineup` | `ModelsPage`'s spec comparison | a measured table with meters |
| `model_profile` | `ModelDetailPage` | ratings bars and spec sheet |
| `lesson_nav` | prev/next at the foot of a lesson | fixed shape, editable targets |

Each lands with a component, a `SectionContent` entry, a registry entry, a
validator and a `SECTION_FIELDS` schema whose `starter` passes its own
validator — the four-Record rule the compiler and structural tests enforce.

### Progress derivation

`src/data/claudeCodeProgress.ts` stops reading the mirror and builds
`progressModules` from CMS pages carrying `progressId`. A test asserts the
resulting id set is exactly the set the mirror produces today.

## Phases

Each phase ends green (`npm run build`, `npm run lint`, `npm test`) and is its
own commit.

**Phase 0 — Checkpoint.** Delete `src/cms/scratch-demo.test.ts` and
`scripts/shoot-blocks.scratch.mjs`; delete the stray `content/pages/new-page.json`;
un-publish `block-demo` (kept as an internal reference page, off the site).
Commit and push the block library.

**Phase 1 — Design unification.** The 15 legacy sections move onto
`_kit`/`_tokens`. Screenshots before and after.

**Phase 2 — CMS platform.** Page properties, the routing rule, global settings,
the `lesson` layout renderer, progress derived from CMS content.

**Phase 3 — The six section types.**

**Phase 4 — Migration and fill.** A one-shot script converts the mirror into
page files: the hub, 11 lessons (Notion blocks become real `text_block`,
`code_sample`, `callout`, `faq`, `steps` rows), 3 model pages, `/claude-design`.
Then the three stub pages get real content.

**Phase 5 — Retire and verify.** Delete `generated.json`, `data/content.ts`,
`data/subpages.ts`, `DynamicPage`, `BlankPage`, `scripts/sync-notion.mjs` and
its workflow, and the npm scripts pointing at them. Full `make check` plus a
screenshot sweep. Push.

## Testing

The existing structural suite already fails on an incomplete section type, a
drifted anchor, a starter that cannot validate, a stored section that no longer
parses, and a page sitting on a slug the router owns. Added:

- page-property parsing, including absence-storage of every default;
- the `parent` routing rule, both directions;
- settings validation and its defaults;
- `progressModules` id set unchanged from the mirror's;
- the migration script's output parses through `parseSection`;
- every new type's starter, anchor and select options, via the existing
  structural tests (no new test code needed — they iterate the registry).

## Risks

1. **Character loss.** Hand-art-directed pages converted to blocks can read as
   generic. Mitigation: the six sealed types. If a page still looks worse than
   today, say so and keep that one page bespoke rather than ship a downgrade.
2. **Progress data.** Module ids are user data in Supabase. Pinned by a test.
3. **Scope.** Phases 1 and 4 are long. They are separable commits, so the work
   is reviewable and revertible per phase.
