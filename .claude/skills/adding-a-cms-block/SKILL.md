---
name: adding-a-cms-block
description: Use when adding, removing, or changing a CMS section type in the Claude-ON repo — a new block for the /admin add menu, a new field on an existing block, or a changed content shape. Also use when a block shows "Not appearing" in the editor, or when a starter or anchor test fails.
---

# Adding a CMS block type

The set of block types is a TypeScript union, and **four separate maps are typed as total
`Record`s over it**. Adding a type without adding it to all four is a compile error. That
enforcement is the entire safety mechanism of this CMS. Never weaken it with `Partial`,
`as`, or a runtime fallback — if the compiler stops complaining before you are done, you
broke the thing that was protecting you.

## The four places, in the order you must do them

| # | File | Record | Answers |
|---|---|---|---|
| 1 | `src/shared/content.ts` | `SectionType` + `SectionContent[type]` | What shape is its content? |
| 2 | `src/web/sections/PascalCase.tsx` | — | Which component renders it? |
| 3 | `src/shared/registry.ts` | `SECTION_REGISTRY[type]` | How is it wired in? |
| 4 | `src/cms/content.ts` + `src/cms/fields.ts` | `PARSERS` + `SECTION_FIELDS` | How is it validated, and what can an editor edit? |

Do step 1 first — the content shape **is** the component's props type, so the component
cannot be written until the shape exists. Steps 2–4 are compile errors until done.

Naming: `card_grid` (snake_case type) → `CardGrid.tsx` (PascalCase file). The registry's
import path is what the tests read to find your component.

## The trap that has no compile error

**A field `kind` must match the shape at its key.** The type system does not check this —
`SECTION_FIELDS` is typed loosely against the content shape, so a mismatch compiles, saves
a wrongly-shaped blob, and the section silently stops appearing.

The one that bites: `kind: 'image'` binds the **bare `src` string**, not a `MediaRef`
(decision log §14.6). So:

```ts
// shape: { photo: MediaRef }           →  WRONG. Saves a string; validator wants {src, alt}.
{ key: 'photo', label: 'Picture', kind: 'image' }

// shape: { photo: MediaRef }           →  right: a group writes the pair
picture('photo', 'Picture')             // the helper in fields.ts

// shape: { src: string }               →  right: the bare kind matches a bare string
{ key: 'src', label: 'Picture', kind: 'image' }
```

Same logic for `link` (writes `{label, href}`) vs `href` (writes a bare string).

## `starter` is required, and it is load-bearing

Every type needs one. It does two jobs: a freshly added section renders immediately (the
editor edits words, not a blank form), and **the add menu previews a type by rendering its
starter with the real component**.

A starter must:
- pass its own validator — a test enforces this, so no type can be born "Not appearing";
- produce a non-empty excerpt — `sectionExcerpt` must find real words in it, or the row is
  unidentifiable in the page list;
- point only at media that exists. `public/` is thin. Prefer starters that need no assets:
  design the component to fall back (a monogram for a missing portrait, a wordmark for a
  missing logo) and the starter costs nothing.

Placeholder words never reach the live site on their own — a new section is born **hidden**.

## Choosing what is required

Follow the existing policy exactly. It is in `src/cms/content.ts`'s header and it is not
arbitrary:

| Case | Rule |
|---|---|
| Feeds an interactive element with no absence-guard | **Required** — missing drops it (a half-filled `cta` drops as a pair, so no button goes nowhere) |
| The section's whole reason for existing | **Required non-empty** — empty array drops the whole section |
| Everything else | **Defaults** to `""` / `[]` / a documented value; still renders |

Numbers clamp. Unknown enum values fall back to a documented default, so rows saved before
a field existed still render. Arrays cap. A malformed blob drops **one section, never the
page**.

New `select` options need their value accepted by the parser — a test asserts every option
you offer survives validation.

## Registry entry

```ts
media_feature: { Component: MediaFeature, mode: 'primary', runsOn: true },
```

`mode` is documentation only — it records what the type is *supposed* to be and drives
nothing. `runsOn: true` means two adjacent sections of this type read as one band (the
second drops its top padding). Set it when stacking two is a real pattern (features,
quotes, code samples); leave it off when it isn't (a pricing table, a closing banner).

## `anchor` mirrors a real id

`SECTION_FIELDS[type].anchor` must equal the literal `id="…"` the component renders, or the
component must render no literal id at all. `src/cms/anchors.test.ts` reads the component
source and fails the build either way. Most blocks declare no anchor — the chapter heading
above them owns the `#id`.

## Sealed vs composed

Composed is the default: every string, picture and link is a field. **Sealed** (`kind` still
normal, `sealed: true`) exposes copy but never internal layout, motion or timing —
`ecosystem_map` and `rich_text`. Editors still add, remove, reorder and hide a sealed block;
they just cannot reach inside. The editor shows a "Fixed layout" chip.

## Before you claim it works

```bash
make check     # tsc + eslint + vitest + build
```

The tests that will catch you, and what each means:

- **every starter passes its own validator** — your starter is missing a required field.
- **the anchor mirror matches** — you set a literal `id=` with no `anchor`, or vice versa.
- **every dropdown option survives validation** — your parser rejects an option you offer.
- **no form writes the same key twice** — two fields share a `key`.
- **every section type has a registry entry / validator / field schema** — you did three of
  the four steps.
- **the real content files all validate** — you changed a shape and broke stored content.
  Either keep the old shape readable (default the new field) or migrate the JSON.

## Scope check

Editors get exactly five verbs: add, remove, reorder, change text, change a picture — plus
page lifecycle. There is no rich-text builder, no drag-and-drop designer, no versioning
inside a section. Layout, colour, motion and breakpoints are owned by the design code and
are not reachable from the editor. **A request that needs a sixth verb stops and asks.**

For how the component should actually look, use the `claude-on-design` skill.
