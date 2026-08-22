/**
 * Validation at the section boundary.
 *
 * Every stored blob is validated before it renders. A malformed blob drops
 * **one section, never the page**. The same rules apply to a hand-edited JSON
 * file and to a form submission. (design.md §5)
 *
 * The required-vs-defaulted policy:
 *   - feeds an interactive element with no absence-guard  → required
 *   - is the section's whole reason for existing          → required non-empty
 *   - everything else                                     → defaults, still renders
 */

import {
  CARD_HOVERS,
  SECTION_SURFACES,
  STATUS_VALUES,
  type CardHover,
  type LinkRef,
  type MediaRef,
  type NBlock,
  type Section,
  type SectionContent,
  type SectionSurface,
  type SectionType,
  type SharedBlock,
  type StatusValue,
  type StoredSection,
  type StoredShared,
} from '@shared/content'

/* ----------------------------- primitives ----------------------------- */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

/** A plain string, defaulting to "". Numbers are accepted and stringified. */
function str(v: unknown, fallback = ''): string {
  if (typeof v === 'string') return v
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  return fallback
}

function bool(v: unknown, fallback = false): boolean {
  return typeof v === 'boolean' ? v : fallback
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, Math.round(n)))
}

/** A tolerant list: non-array → [], each item mapped, nulls dropped, capped. */
function list<T>(v: unknown, map: (item: unknown) => T | null, cap = 50): T[] {
  if (!Array.isArray(v)) return []
  const out: T[] = []
  for (const item of v) {
    if (out.length >= cap) break
    const mapped = map(item)
    if (mapped !== null) out.push(mapped)
  }
  return out
}

/** A list of plain strings — blanks dropped, since a blank chip renders as a gap. */
function strings(v: unknown, cap = 50): string[] {
  return list(v, (item) => {
    const s = str(item).trim()
    return s === '' ? null : s
  }, cap)
}

/**
 * A picture. `src` is required — an image with no source is a broken icon —
 * but `alt` may be empty, because a decorative image is `alt=""`.
 */
function media(v: unknown): MediaRef | null {
  if (!isObj(v)) return null
  const src = str(v.src).trim()
  if (!src) return null
  return { src, alt: str(v.alt) }
}

/** A link with its own words. Half-filled (no label or no target) is dropped. */
function link(v: unknown): LinkRef | null {
  if (!isObj(v)) return null
  const label = str(v.label).trim()
  const href = str(v.href).trim()
  if (!label || !href) return null
  return { label, href }
}

function status(v: unknown): StatusValue {
  return STATUS_VALUES.includes(v as StatusValue) ? (v as StatusValue) : 'Not started'
}

/** Anything not a known hover falls back to `tilt`, so rows saved before the
 *  field existed render unchanged. */
function cardHover(v: unknown): CardHover {
  return CARD_HOVERS.includes(v as CardHover) ? (v as CardHover) : 'tilt'
}

/** Imported rich content. Recursive; depth-capped so a cyclic import can't hang. */
function blocks(v: unknown, depth = 0): NBlock[] {
  if (!Array.isArray(v) || depth > 6) return []
  const out: NBlock[] = []
  for (const item of v) {
    if (out.length >= 400) break
    if (!isObj(item)) continue
    const type = str(item.type).trim()
    if (!type) continue
    const block: NBlock = { type }
    if (item.text !== undefined) block.text = str(item.text)
    if (item.lang !== undefined) block.lang = str(item.lang)
    if (item.icon !== undefined) block.icon = str(item.icon)
    if (item.url !== undefined) block.url = str(item.url)
    if (Array.isArray(item.cells)) {
      block.cells = list(item.cells, (row) => (Array.isArray(row) ? row.map((c) => str(c)) : null), 100)
    }
    if (Array.isArray(item.children)) block.children = blocks(item.children, depth + 1)
    out.push(block)
  }
  return out
}

/* ------------------------------ parsers ------------------------------ *
 * A parser returns the validated content, or `null` to drop the section.
 * PARSERS is a total Record: a new SectionType with no parser is a compile
 * error, which is the enforcement mechanism — never weakened with Partial.
 * -------------------------------------------------------------------- */

type Parser<T extends SectionType> = (raw: Record<string, unknown>) => SectionContent[T] | null

type Parsers = { [T in SectionType]: Parser<T> }

export const PARSERS: Parsers = {
  hero: (r) => ({
    title: str(r.title),
    accent: str(r.accent),
    heading: str(r.heading),
    intro: str(r.intro),
    showOrb: bool(r.showOrb, true),
    scrollCue: str(r.scrollCue),
  }),

  section_intro: (r) => ({
    chapter: str(r.chapter),
    kicker: str(r.kicker),
    title: str(r.title),
    lead: str(r.lead),
    anchorId: str(r.anchorId).trim(),
  }),

  // A table with no rows is a header and a rule — visibly broken, so it drops.
  products_table: (r) => {
    const cols = isObj(r.columns) ? r.columns : {}
    const rows = list(
      r.rows,
      (item) => {
        if (!isObj(item)) return null
        const title = str(item.title).trim()
        return title ? { title, where: str(item.where) } : null
      },
      100,
    )
    if (rows.length === 0) return null
    return {
      heading: str(r.heading),
      columns: { index: str(cols.index, '#'), title: str(cols.title, 'Page Title'), where: str(cols.where, 'Where') },
      rows,
    }
  },

  use_case_table: (r) => {
    const cols = isObj(r.columns) ? r.columns : {}
    const rows = list(
      r.rows,
      (item) => {
        if (!isObj(item)) return null
        const want = str(item.want).trim()
        return want ? { want, use: str(item.use) } : null
      },
      100,
    )
    if (rows.length === 0) return null
    return {
      heading: str(r.heading),
      columns: { want: str(cols.want, 'When I want to…'), use: str(cols.use, 'Use') },
      rows,
    }
  },

  ecosystem_map: (r) => ({
    heading: str(r.heading),
    quote: str(r.quote),
    ascii: str(r.ascii),
  }),

  // The cards are the gallery's whole reason for existing.
  knowledge_gallery: (r) => {
    const cards = list(
      r.cards,
      (item) => {
        if (!isObj(item)) return null
        const name = str(item.name).trim()
        if (!name) return null
        return {
          icon: str(item.icon),
          name,
          blurb: str(item.blurb),
          href: str(item.href).trim(),
          status: status(item.status),
          startWith: bool(item.startWith),
        }
      },
      24,
    )
    if (cards.length === 0) return null
    return {
      dbLabel: str(r.dbLabel),
      startWithLabel: str(r.startWithLabel, 'Start with'),
      thenExploreLabel: str(r.thenExploreLabel, 'Then explore'),
      cards,
    }
  },

  card_grid: (r) => {
    const cards = list(
      r.cards,
      (item) => {
        if (!isObj(item)) return null
        const title = str(item.title).trim()
        if (!title) return null
        return { icon: str(item.icon), title, body: str(item.body), href: str(item.href).trim() }
      },
      24,
    )
    if (cards.length === 0) return null
    return {
      heading: str(r.heading),
      lead: str(r.lead),
      columns: num(r.columns, 3, 1, 4),
      hover: cardHover(r.hover),
      cards,
    }
  },

  steps: (r) => {
    const steps = list(
      r.steps,
      (item) => {
        if (!isObj(item)) return null
        const title = str(item.title).trim()
        return title ? { title, body: str(item.body) } : null
      },
      20,
    )
    if (steps.length === 0) return null
    return { heading: str(r.heading), lead: str(r.lead), steps }
  },

  stat_row: (r) => {
    const stats = list(
      r.stats,
      (item) => {
        if (!isObj(item)) return null
        const figure = str(item.figure).trim()
        return figure ? { figure, label: str(item.label) } : null
      },
      8,
    )
    if (stats.length === 0) return null
    return { heading: str(r.heading), stats }
  },

  // The CTA feeds a link with no absence-guard, so a half-filled one is dropped
  // entirely rather than rendering a button that goes nowhere.
  callout: (r) => {
    const cta = link(r.cta)
    return {
      icon: str(r.icon),
      title: str(r.title),
      body: str(r.body),
      ...(cta ? { cta } : {}),
    }
  },

  reference_list: (r) => {
    const references = list(r.references, link, 40)
    if (references.length === 0) return null
    return { heading: str(r.heading, 'References'), note: str(r.note), references }
  },

  idea_board: (r) => ({
    heading: str(r.heading, 'Ideas to do'),
    tagsLabel: str(r.tagsLabel, 'Some Tags'),
    tags: strings(r.tags, 40),
    skillsLabel: str(r.skillsLabel, 'Skills'),
    skills: strings(r.skills, 40),
    questionsLabel: str(r.questionsLabel, 'Questions in mind'),
    questions: strings(r.questions, 40),
    images: list(r.images, media, 12),
  }),

  rich_text: (r) => {
    const b = blocks(r.blocks)
    if (b.length === 0) return null
    return { heading: str(r.heading), blocks: b }
  },

  // A nav with no links is a bare wordmark — the links are the point.
  nav: (r) => {
    const links = list(
      r.links,
      (item) => {
        if (!isObj(item)) return null
        const label = str(item.label).trim()
        const href = str(item.href).trim()
        return label && href ? { label, href } : null
      },
      12,
    )
    if (links.length === 0) return null
    return {
      wordmark: str(r.wordmark),
      accent: str(r.accent),
      links,
      showThemeToggle: bool(r.showThemeToggle, true),
      showAccount: bool(r.showAccount, true),
    }
  },

  // Chrome: renders sensibly however little it holds, so nothing is required.
  // Half-filled links are dropped like every other link.
  footer: (r) => ({
    marquee: str(r.marquee),
    note: str(r.note),
    stamp: str(r.stamp),
    links: list(
      r.links,
      (item) => {
        if (!isObj(item)) return null
        const label = str(item.label).trim()
        const href = str(item.href).trim()
        return label && href ? { label, href } : null
      },
      12,
    ),
    showBackToTop: bool(r.showBackToTop, true),
  }),
}

/* ------------------------- the section boundary ------------------------- */

const isKnownType = (t: string): t is SectionType => t in PARSERS

/** Dev-only, and quiet in Node (this module is shared with the store). */
function warn(message: string) {
  console.warn(`[cms] ${message}`)
}

/** Validate one stored row's content, or `null` to drop the section. */
export function parseContent(type: string, content: unknown): SectionContent[SectionType] | null {
  // `type` is a string, not a SectionType: it came from a JSON file TS never
  // checked, so an unrecognised value is a real runtime possibility. Look it up
  // guardedly — never a thrown `undefined(...)`.
  if (!isKnownType(type)) {
    warn(`unknown section type "${type}" — dropped`)
    return null
  }
  const raw = isObj(content) ? content : {}
  const parser = PARSERS[type] as Parser<SectionType>
  return parser(raw)
}

/** An unrecognised surface becomes `undefined`, never a fallback — guessing a
 *  colour because a value was mistyped repaints a band for no reason. */
function surface(v: unknown): SectionSurface | undefined {
  return SECTION_SURFACES.includes(v as SectionSurface) ? (v as SectionSurface) : undefined
}

/** Absent-means-on: only an explicit `false` turns the switch off. */
export function revealOf(v: unknown): false | undefined {
  return v === false ? false : undefined
}

/** Validate a stored page row. Returns the `Section`, or `null` to drop it. */
export function parseSection(row: StoredSection): Section | null {
  const content = parseContent(row.type, row.content)
  if (content === null) {
    warn(`section "${row.id}" (${row.type}) failed validation — dropped`)
    return null
  }
  const background = surface(row.background)
  const reveal = revealOf(row.reveal)
  return {
    id: str(row.id, row.type),
    type: row.type,
    sort_order: num(row.sort_order, 0, -1e6, 1e6),
    visible: bool(row.visible),
    ...(background ? { background } : {}),
    ...(reveal === false ? { reveal } : {}),
    content,
  } as Section
}

/** Validate a shared block. `null` when hidden, missing or invalid. */
export function parseShared(row: StoredShared | null | undefined): SharedBlock | null {
  if (!row) return null
  const content = parseContent(row.type, row.content)
  if (content === null) return null
  return { id: str(row.id, row.type), type: row.type, visible: bool(row.visible), content } as SharedBlock
}

/** Does this row render? Used by the editor to flag "Showing" but "Not appearing". */
export function sectionRenders(row: StoredSection): boolean {
  return parseContent(row.type, row.content) !== null
}
