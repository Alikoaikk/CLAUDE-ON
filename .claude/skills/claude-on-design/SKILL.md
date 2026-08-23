---
name: claude-on-design
description: Use when building, restyling, or reviewing any visual component in the Claude-ON site — anything under src/web/sections/, src/components/, or src/index.css. Covers the token palette, the band rhythm, the motion switch, and the CSS-layering traps that make correct-looking Tailwind silently do nothing.
---

# Claude-ON design system

The site has a committed identity: warm layered dark and warm cream light, one coral
accent, Fraunces + Inter + JetBrains Mono, bento cards at 2rem radii. Your job when
adding to it is to **extend that system, not to design a new one**. Every band on the
page should look like it was drawn by the same hand.

Build from `src/web/sections/_kit.tsx`. Read it before writing a component — it is the
vocabulary, and re-typing its contents by hand is how the drift this file exists to
prevent got started.

## The rules that are not style opinions

These are correctness, not taste. Each one has silently shipped a bug here before.

### Never write a raw colour

`#d97757`, `rgba(217,119,87,.1)`, `hsl(...)` — all forbidden in components. The site has
**two themes**; a literal colour is correct in exactly one of them. Use the tokens:

`text-ink` `text-muted` `text-faint` `text-coral` `text-code` · `bg-bg` `bg-surface`
`bg-elevated` `bg-tint-1` `bg-tint-2` `bg-coral` `bg-coral-bright` `bg-peach` ·
`border-line`

Opacity modifiers are the sanctioned way to vary them: `bg-coral/30`, `border-coral/40`,
`ring-coral/10`. Need a computed colour in a gradient or style object? `color-mix(in srgb,
var(--color-coral) 10%, transparent)` — never a literal.

### Never write `font-sans`

Inter is set globally on `body`. Body copy takes **no** family class. Use `font-display`
(Fraunces) for headings and `font-mono` (JetBrains Mono) for eyebrows, dates, ordinals and
labels. Mono is the site's *data* face — if you are setting a date, a price or a count,
that is why it goes in mono, not decoration.

### Padding goes on the single outermost element

`SectionList` applies `[&>*]:pt-0` to a section's **direct children** so two adjacent bands
of the same type read as one. A component that pads an inner wrapper breaks that silently.
Use `BAND.body` / `BAND.tight` / `BAND.open` on the outermost element and nowhere else.

### Never render a literal `id="..."`

`src/cms/anchors.test.ts` reads component source and fails the build if a component sets a
literal id while `SECTION_FIELDS[type].anchor` declares none — the mirror is the only thing
keeping CMS link destinations honest. A **computed** id is fine and is what you want for
`aria-controls`: `` id={`faq-answer-${i}`} ``.

### `.card` is unlayered CSS and outranks your utilities

`.card` in `index.css` declares `border` and `box-shadow` outside any `@layer`. Tailwind
utilities live in `@layer utilities`, which loses. So `ring-1` or `border-coral/50` on a
`.card` **does nothing at all** — no error, just no ring. To outline a card, draw a
`pointer-events-none absolute inset-0` overlay carrying the border. The same trap applies
to any unlayered class in `index.css`.

### Don't interpolate Tailwind class names

`` grid-cols-${n} `` produces nothing — Tailwind's scanner never sees it. Write the lookup
out: `const COLS = { 1: 'grid-cols-1', 2: 'grid-cols-1 sm:grid-cols-2', ... }`.

## Motion

One easing curve for the whole site: `[0.22, 1, 0.36, 1]`, exported as `EASE`. Entrances
fire once, `-60px` before the fold (`VIEWPORT`).

**Every entrance must be guarded.** Two switches have to be respected: the CMS `reveal`
row/page property, and the reader's own reduced-motion setting. `useMotionOn()` is both:

```tsx
const on = useMotionOn()
<motion.div
  initial={on ? { opacity: 0, y: 20 } : false}
  whileInView={{ opacity: 1, y: 0 }}
  viewport={VIEWPORT}
  transition={{ duration: 0.6, delay: i * 0.07, ease: EASE }}
/>
```

`initial={false}` is what makes "off" render the finished state with no flash — never
`initial={{ opacity: 1 }}`.

In practice use `<Rise index={i}>` from the kit, which is exactly the above.

**CSS animations need the same guard in JS.** `.animate-marquee`, `.animate-float-slow` and
friends are covered by the global `prefers-reduced-motion` block in `index.css`, but that
block knows nothing about the CMS reveal switch. Gate the class on `useMotionOn()`.

## Writing the component

- Guard every optional string: `{heading && <h3 …>}`. An editor clearing a field must not
  leave a hole where a heading used to be.
- Images always carry `alt`. Empty alt is valid and means decorative — the validator allows
  it deliberately, so don't invent alt text.
- Don't remove focus outlines. `:focus-visible` is styled globally in coral.
- Responsive to 375px. Wide things (tables, code) scroll inside their own container; the
  page body never scrolls sideways.
- Reach for what exists before building: `Collapse`, `Lightbox`, `CodeBlock`, `InlineMd`,
  `TiltCard` in `src/components/ui/`. `InlineMd` renders `**bold**` and `` `code` `` and
  nothing else — it is not a markdown renderer.

## Taste

One memorable move per band, and it should encode something true about the content rather
than decorate it. A timeline may draw a rule down its side because chronology is real
information; an FAQ may not number its questions, because they are not a sequence.

Spend boldness once. `cta_banner` is the one place coral goes to full strength — everywhere
else it is a hairline, a dot, or a small mark. When a band feels flat, the fix is usually
better type and spacing, not another effect.

## Red flags

| Thought | Reality |
|---|---|
| "I'll just use the hex, it matches" | It matches *one* theme. Use the token. |
| "A `ring-1` will outline this card" | `.card` is unlayered and beats it. Nothing will happen. |
| "`font-sans` makes the body copy explicit" | It's already global. Writing it is noise. |
| "I'll pad the inner wrapper, same result" | It breaks run-on bands. Outermost element only. |
| "This animation is small, it doesn't need the guard" | Reveal-off and reduced-motion both have to work. |
| "`grid-cols-${cols}` is cleaner than a lookup" | Tailwind emits nothing for it. |
