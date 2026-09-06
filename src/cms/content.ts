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

import { slugify } from './slug'
import {
  CARD_HOVERS,
  MEDIA_SIDES,
  PAGE_LAYOUTS,
  SECTION_SURFACES,
  STATUS_VALUES,
  TEXT_ALIGNS,
  type CardHover,
  type LinkRef,
  type MediaRef,
  type MediaSide,
  type NBlock,
  type PageLayout,
  type PageProperties,
  type Section,
  type SectionContent,
  type SectionSurface,
  type SectionType,
  type SharedBlock,
  type StatusValue,
  type StoredSection,
  type StoredShared,
  type TextAlign,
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

function mediaSide(v: unknown): MediaSide {
  return MEDIA_SIDES.includes(v as MediaSide) ? (v as MediaSide) : 'right'
}

function textAlign(v: unknown): TextAlign {
  return TEXT_ALIGNS.includes(v as TextAlign) ? (v as TextAlign) : 'left'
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

  // The picture is the block's whole reason for existing — without one this is
  // a text block that has taken half the width for nothing.
  media_feature: (r) => {
    const image = media(r.image)
    if (!image) return null
    const cta = link(r.cta)
    return {
      eyebrow: str(r.eyebrow),
      heading: str(r.heading),
      body: str(r.body),
      image,
      mediaSide: mediaSide(r.mediaSide),
      bullets: strings(r.bullets, 8),
      ...(cta ? { cta } : {}),
    }
  },

  // A written block with nothing written in it is a gap on the page.
  text_block: (r) => {
    const body = str(r.body).trim()
    if (!body) return null
    return { heading: str(r.heading), body, align: textAlign(r.align) }
  },

  // A question with no answer is still worth showing — an answer being written
  // is recoverable. A row with no question is not.
  faq: (r) => {
    const items = list(
      r.items,
      (item) => {
        if (!isObj(item)) return null
        const question = str(item.question).trim()
        return question ? { question, answer: str(item.answer) } : null
      },
      40,
    )
    if (items.length === 0) return null
    return { heading: str(r.heading), lead: str(r.lead), items }
  },

  timeline: (r) => {
    const entries = list(
      r.entries,
      (item) => {
        if (!isObj(item)) return null
        const title = str(item.title).trim()
        return title ? { date: str(item.date), title, body: str(item.body) } : null
      },
      40,
    )
    if (entries.length === 0) return null
    return { heading: str(r.heading), lead: str(r.lead), entries }
  },

  code_sample: (r) => {
    const code = str(r.code)
    // trimmed only for the emptiness test — leading indentation is the sample
    if (!code.trim()) return null
    return {
      heading: str(r.heading),
      lead: str(r.lead),
      filename: str(r.filename),
      lang: str(r.lang, 'bash'),
      code,
    }
  },

  quote: (r) => {
    const quote = str(r.quote).trim()
    if (!quote) return null
    return {
      quote,
      attribution: str(r.attribution),
      role: str(r.role),
      // a quote stands on its own; the portrait is decoration and may be absent
      portrait: media(r.portrait) ?? { src: '', alt: '' },
    }
  },

  // `label` is required because it is simultaneously the alt text and the
  // wordmark drawn when there is no image — a logo can never be unlabelled.
  logo_strip: (r) => {
    const logos = list(
      r.logos,
      (item) => {
        if (!isObj(item)) return null
        const label = str(item.label).trim()
        return label ? { src: str(item.src).trim(), label, href: str(item.href).trim() } : null
      },
      24,
    )
    if (logos.length === 0) return null
    return { heading: str(r.heading), logos, drift: bool(r.drift) }
  },

  pricing_table: (r) => {
    const plans = list(
      r.plans,
      (item) => {
        if (!isObj(item)) return null
        const name = str(item.name).trim()
        if (!name) return null
        const cta = link(item.cta)
        return {
          name,
          price: str(item.price),
          cadence: str(item.cadence),
          body: str(item.body),
          features: strings(item.features, 20),
          ...(cta ? { cta } : {}),
          featured: bool(item.featured),
        }
      },
      6,
    )
    if (plans.length === 0) return null
    return { heading: str(r.heading), lead: str(r.lead), note: str(r.note), plans }
  },

  // A closing band with no ask in it is a coloured rectangle.
  cta_banner: (r) => {
    const heading = str(r.heading).trim()
    if (!heading) return null
    const primary = link(r.primary)
    const secondary = link(r.secondary)
    return {
      eyebrow: str(r.eyebrow),
      heading,
      body: str(r.body),
      ...(primary ? { primary } : {}),
      ...(secondary ? { secondary } : {}),
    }
  },

  gallery: (r) => {
    const images = list(r.images, media, 40)
    if (images.length === 0) return null
    return {
      heading: str(r.heading),
      lead: str(r.lead),
      columns: num(r.columns, 3, 2, 4),
      images,
    }
  },

  video_embed: (r) => {
    const src = str(r.src).trim()
    if (!src) return null
    return {
      heading: str(r.heading),
      lead: str(r.lead),
      src,
      poster: media(r.poster) ?? { src: '', alt: '' },
      caption: str(r.caption),
      ambient: bool(r.ambient),
    }
  },

  feature_list: (r) => {
    const items = list(
      r.items,
      (item) => {
        if (!isObj(item)) return null
        const title = str(item.title).trim()
        return title ? { icon: str(item.icon), title, body: str(item.body) } : null
      },
      24,
    )
    if (items.length === 0) return null
    return {
      heading: str(r.heading),
      lead: str(r.lead),
      columns: num(r.columns, 3, 1, 3),
      items,
    }
  },

  // `photo.src` may be empty — the component draws a monogram instead, so a
  // team can be listed before anyone has supplied portraits.
  team_grid: (r) => {
    const people = list(
      r.people,
      (item) => {
        if (!isObj(item)) return null
        const name = str(item.name).trim()
        if (!name) return null
        return {
          photo: media(item.photo) ?? { src: '', alt: '' },
          name,
          role: str(item.role),
          bio: str(item.bio),
          href: str(item.href).trim(),
        }
      },
      24,
    )
    if (people.length === 0) return null
    return { heading: str(r.heading), lead: str(r.lead), people }
  },

  // The lessons are the path's whole reason for existing; a group with none
  // under it is a heading pointing at nothing, so it drops before the section
  // does. `href` and `progressId` both default: a lesson can be listed on the
  // path before it is written, and one nobody ticks off is still a lesson.
  lesson_path: (r) => {
    const phases = list(
      r.phases,
      (item) => {
        if (!isObj(item)) return null
        const lessons = list(
          item.lessons,
          (entry) => {
            if (!isObj(entry)) return null
            const title = str(entry.title).trim()
            if (!title) return null
            return {
              title,
              blurb: str(entry.blurb),
              href: str(entry.href).trim(),
              // trimmed: matched against a stored progress row, where a
              // trailing space would silently read as a different lesson
              progressId: str(entry.progressId).trim(),
            }
          },
          24,
        )
        if (lessons.length === 0) return null
        return { label: str(item.label), hint: str(item.hint), lessons }
      },
      8,
    )
    if (phases.length === 0) return null
    return { eyebrow: str(r.eyebrow), heading: str(r.heading), lead: str(r.lead), phases }
  },

  // Without a progress name there is nothing to record against, so this is a
  // control that cannot control anything. The signed-out words fall back rather
  // than default-through-absence: a link with no words cannot be clicked.
  progress_marker: (r) => {
    const progressId = str(r.progressId).trim()
    if (!progressId) return null
    return {
      label: str(r.label),
      signedOutLabel: str(r.signedOutLabel).trim() || 'Sign in to save progress',
      progressId,
    }
  },

  install_steps: (r) => {
    const steps = list(
      r.steps,
      (item) => {
        if (!isObj(item)) return null
        const title = str(item.title).trim()
        if (!title) return null
        return {
          title,
          body: str(item.body),
          note: str(item.note),
          blocks: list(
            item.blocks,
            (block) => {
              if (!isObj(block)) return null
              const code = str(block.code)
              // trimmed only for the emptiness test — the indentation is the
              // command, and an empty terminal window is not worth drawing
              if (!code.trim()) return null
              return { label: str(block.label), code, lang: str(block.lang).trim() || 'bash' }
            },
            6,
          ),
        }
      },
      20,
    )
    if (steps.length === 0) return null
    return { heading: str(r.heading), lead: str(r.lead), steps }
  },

  model_matrix: (r) => {
    const models = list(
      r.models,
      (item) => {
        if (!isObj(item)) return null
        const name = str(item.name).trim()
        if (!name) return null
        return {
          name,
          family: str(item.family),
          tagline: str(item.tagline),
          badge: str(item.badge),
          context: str(item.context),
          strengths: strings(item.strengths, 8),
          bestFor: str(item.bestFor),
          href: str(item.href).trim(),
        }
      },
      8,
    )
    if (models.length === 0) return null
    return { eyebrow: str(r.eyebrow), heading: str(r.heading), lead: str(r.lead), models }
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

/**
 * Validate the page-level properties.
 *
 * Returns ONLY the properties that differ from their default, so the result can
 * be spread straight onto a page and every default stays stored as absence
 * (design.md §5). Anything unrecognised falls back rather than dropping the
 * page: a page saved by a later build must still render on this one.
 *
 * `ownSlug`, when given, is the slug of the page being parsed — used to refuse
 * a page that names itself as its own parent.
 */
export function parsePageProperties(v: unknown, ownSlug?: string): PageProperties {
  if (!isObj(v)) return {}
  const out: PageProperties = {}

  /* switches. Absence is the default in both directions, so each one only
     records the value that is NOT its default. */
  if (v.reveal === false) out.reveal = false
  if (v.showToc === true) out.showToc = true
  if (v.inNav === true) out.inNav = true

  const layout = str(v.layout).trim()
  if ((PAGE_LAYOUTS as readonly string[]).includes(layout) && layout !== 'site')
    out.layout = layout as PageLayout

  /* A parent becomes both a URL segment and a lookup key, so it is held to the
     same shape a slug is. That is what stops `../../etc/passwd` from ever
     reaching a route — and a page cannot parent itself, which would put it at
     /x/x with a breadcrumb pointing back at the page you are already on. */
  const parent = str(v.parent).trim()
  if (parent && parent === slugify(parent) && parent !== ownSlug) out.parent = parent

  const icon = str(v.icon).trim()
  if (icon) out.icon = icon

  /* Trimmed: this is matched against a stored progress id, and a trailing
     space would silently read as a different module. */
  const progressId = str(v.progressId).trim()
  if (progressId) out.progressId = progressId

  const metaTitle = str(v.metaTitle).trim()
  if (metaTitle) out.metaTitle = metaTitle

  const socialImage = str(v.socialImage).trim()
  if (socialImage) out.socialImage = socialImage

  /* Words, so their spacing belongs to whoever typed them — only the
     all-blank case is dropped, since a menu entry with no label is a gap. */
  const navLabel = str(v.navLabel)
  if (navLabel.trim()) out.navLabel = navLabel

  if (typeof v.navOrder === 'number' && Number.isFinite(v.navOrder))
    out.navOrder = num(v.navOrder, 0, 0, 999)

  return out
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
