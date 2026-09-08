/**
 * The shared vocabulary every section band is built from — the half of it that
 * is not a component.
 *
 * Split from `_kit.tsx` because Fast Refresh only works when a module exports
 * components alone; constants and hooks live here so the components next door
 * stay hot-reloadable.
 *
 * Presentation only. It holds no section's content shape and no editor field,
 * so it lives in `@web` and never crosses into `@shared` or `@cms`.
 */

import { useReducedMotion } from 'motion/react'
import { useRevealOn } from '@shared/reveal'

/* ------------------------------- rhythm ------------------------------- */

/**
 * The three vertical rhythms a band can have. The distinction is real:
 * `body` sits under a chapter heading that already opened the air, so it stays
 * tight; `open` is a standalone statement that has to open its own.
 *
 * Padding belongs on the outermost element and nowhere else — `SectionList`
 * zeroes `pt` on a section's **direct children** to run two same-type bands
 * together, so a component that pads an inner wrapper breaks that.
 */
export const BAND = {
  /** a body section under a chapter heading — the common case */
  body: 'relative mx-auto w-full max-w-7xl px-6 py-6',
  /** a section wrapping a `Collapse`, which carries its own padding */
  tight: 'relative mx-auto w-full max-w-7xl px-6 py-3',
  /** a standalone statement: a quote, a closing ask, a strip of logos */
  open: 'relative mx-auto w-full max-w-7xl px-6 py-16 md:py-24',
} as const

export type BandSpace = keyof typeof BAND

/* ----------------------------- typography ----------------------------- */

/**
 * One scale, so a heading's size follows its rank instead of whoever wrote the
 * component. `band` opens a section; `panel` titles a card-sized thing; `item`
 * titles one entry inside a list or grid.
 */
export const TYPE = {
  band: 'font-display text-3xl font-medium text-ink',
  panel: 'font-display text-2xl font-medium text-ink',
  item: 'font-display text-xl font-medium text-ink',
  lead: 'mt-3 max-w-prose text-muted',
  body: 'leading-relaxed text-muted',
  itemBody: 'mt-2 text-sm leading-relaxed text-muted',
  /** the small tracked line above a heading — always mono, always uppercase */
  eyebrow: 'font-mono text-[11px] tracking-[0.25em] text-faint uppercase',
  /** the same line in coral — a separate entry because two colour utilities on
   *  one element resolve by stylesheet order, not class order, and `text-faint`
   *  won every time */
  eyebrowCoral: 'font-mono text-[11px] tracking-[0.25em] text-coral uppercase',
  /** an ordinal or a date: mono, and lined up in a column */
  figure: 'font-mono text-[11px] tracking-[0.2em] text-faint uppercase tabular-nums',
} as const

/* ------------------------------- motion ------------------------------- */

/** The site's one easing curve. Every band uses it; nothing overrides it. */
export const EASE = [0.22, 1, 0.36, 1] as const

/** Entrances fire once, a little before the band reaches the fold. */
export const VIEWPORT = { once: true, margin: '-60px' } as const

/**
 * Whether this band should animate at all: the CMS reveal switch **and** the
 * reader's own reduced-motion setting. Reactive, unlike a bare `matchMedia`
 * read, so changing the OS setting takes effect without a reload.
 */
export function useMotionOn(): boolean {
  const revealOn = useRevealOn()
  const reduced = useReducedMotion()
  return revealOn && !reduced
}
