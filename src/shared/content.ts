/**
 * The contract between the public site (`@web`) and the editor (`@cms`).
 *
 * These types are simultaneously:
 *   - the props contract of every section component, and
 *   - the shape of the `content` blob stored in `content/pages/<slug>.json`.
 *
 * Owned by neither tree. A restyle in `@web` never reaches here; only a changed
 * *content shape* (a field added, removed or renamed) does.
 */

/** A picture. `src` is a path the browser can ask for directly (`/uploads/x.png`). */
export interface MediaRef {
  src: string
  alt: string
}

/** A link with its own words. */
export interface LinkRef {
  label: string
  href: string
}

/** Editor-facing choices whose allowed values live in the contract, not the component. */
export type StatusValue = 'Not started' | 'In progress' | 'Done'
export const STATUS_VALUES: readonly StatusValue[] = ['Not started', 'In progress', 'Done']

/** How a card reacts to the pointer. Declared here so the editor can offer it. */
export type CardHover = 'tilt' | 'lift' | 'none'
export const CARD_HOVERS: readonly CardHover[] = ['tilt', 'lift', 'none']

/**
 * The named surfaces an editor may paint behind any band. Each maps to a CSS
 * class built from the theme tokens (`.surface-*` in index.css), so the ink
 * colours adapt with the theme and no choice an editor can reach loses
 * contrast. Absent = the section's own default (transparent over the page).
 */
export type SectionSurface = 'tint' | 'panel' | 'elevated'
export const SECTION_SURFACES: readonly SectionSurface[] = ['tint', 'panel', 'elevated']

/**
 * A rich-content block, as produced by the Notion importer and rendered by
 * `NotionBlocks`. Recursive: a toggle or list item owns its children.
 */
export interface NBlock {
  type: string
  text?: string
  lang?: string
  icon?: string
  url?: string
  cells?: string[][]
  children?: NBlock[]
}

/* ------------------------------------------------------------------ *
 * The section types. 15 today.
 * Adding a value here without the matching entries in SectionContent,
 * SECTION_REGISTRY, PARSERS and SECTION_FIELDS is a compile error.
 * ------------------------------------------------------------------ */

export type SectionType =
  | 'hero'
  | 'section_intro'
  | 'products_table'
  | 'use_case_table'
  | 'ecosystem_map'
  | 'knowledge_gallery'
  | 'card_grid'
  | 'steps'
  | 'stat_row'
  | 'callout'
  | 'reference_list'
  | 'idea_board'
  | 'rich_text'
  | 'nav'
  | 'footer'

/** One entry per type, giving its exact content shape. */
export interface SectionContent {
  hero: {
    /** rendered as one headline; `accent` is the gradient tail ("-ON") */
    title: string
    accent: string
    heading: string
    intro: string
    /** the animated three.js orb behind the words */
    showOrb: boolean
    scrollCue: string
  }

  section_intro: {
    /** the large chapter index, e.g. "01" */
    chapter: string
    /** the small tracked label after the rule, e.g. "the lineup" */
    kicker: string
    title: string
    lead: string
    /** the `#id` this band answers to, so the nav can scroll to it */
    anchorId: string
  }

  products_table: {
    heading: string
    columns: { index: string; title: string; where: string }
    rows: { title: string; where: string }[]
  }

  use_case_table: {
    heading: string
    columns: { want: string; use: string }
    rows: { want: string; use: string }[]
  }

  ecosystem_map: {
    heading: string
    quote: string
    /** the monospace diagram, drawn as-is */
    ascii: string
  }

  knowledge_gallery: {
    /** the "db / <name> — N pages" line above the cards */
    dbLabel: string
    startWithLabel: string
    thenExploreLabel: string
    cards: {
      icon: string
      name: string
      blurb: string
      href: string
      status: StatusValue
      /** part of the highlighted opening pair */
      startWith: boolean
    }[]
  }

  card_grid: {
    heading: string
    lead: string
    columns: number
    hover: CardHover
    cards: { icon: string; title: string; body: string; href: string }[]
  }

  steps: {
    heading: string
    lead: string
    steps: { title: string; body: string }[]
  }

  stat_row: {
    heading: string
    stats: { figure: string; label: string }[]
  }

  callout: {
    icon: string
    title: string
    body: string
    /** optional call to action; absent when there is nothing to click */
    cta?: LinkRef
  }

  reference_list: {
    heading: string
    note: string
    references: LinkRef[]
  }

  idea_board: {
    heading: string
    tagsLabel: string
    tags: string[]
    skillsLabel: string
    skills: string[]
    questionsLabel: string
    questions: string[]
    images: MediaRef[]
  }

  rich_text: {
    heading: string
    /** imported Notion blocks, rendered by NotionBlocks */
    blocks: NBlock[]
  }

  nav: {
    wordmark: string
    accent: string
    links: { label: string; href: string }[]
    showThemeToggle: boolean
    showAccount: boolean
  }

  footer: {
    /** the oversized outline word that drifts across the top */
    marquee: string
    /** the small line on the left */
    note: string
    /** the monospace stamp on the right, e.g. a "last updated" line */
    stamp: string
    /** optional small links (legal, contact) between note and stamp */
    links: { label: string; href: string }[]
    showBackToTop: boolean
  }
}

/**
 * A validated row.
 *
 * Written as a distributive conditional so TS expands it into a real union of
 * variants — that is what makes `if (s.type === 'hero')` narrow `s.content` too,
 * and lets SectionList hand each component its props without a cast.
 */
export type Section<T extends SectionType = SectionType> = T extends SectionType
  ? {
      id: string
      type: T
      sort_order: number
      visible: boolean
      /** row property: the surface painted behind the band; absent = the type's own default */
      background?: SectionSurface
      /** row property: entrance animation; absent = on, only an explicit false turns it off */
      reveal?: boolean
      content: SectionContent[T]
    }
  : never

/** A shared block: the same row minus `sort_order` — there is no list to order it within. */
export type SharedBlock<T extends SectionType = SectionType> = T extends SectionType
  ? { id: string; type: T; visible: boolean; content: SectionContent[T] }
  : never

/** A page, ready to render: visible sections only, sorted, each blob validated. */
export interface Page {
  slug: string
  title: string
  description: string
  published: boolean
  /** page-level animation switch; absent = on */
  reveal?: boolean
  sections: Section[]
}

/** A page exactly as stored — hidden sections included, nothing validated. */
export interface StoredPage {
  slug: string
  title: string
  description: string
  published: boolean
  /** absent = on; only an explicit false is ever written (defaults are absence) */
  reveal?: boolean
  sections: StoredSection[]
}

/** An unvalidated row off the disk. `type` is `string`: JSON is not typechecked. */
export interface StoredSection {
  id: string
  type: string
  sort_order: number
  visible: boolean
  /** row properties, raw. Stored as absence: only a set surface / an explicit
   *  `false` reveal is ever written to disk. */
  background?: string
  reveal?: boolean
  content: unknown
}

export interface StoredShared {
  id: string
  type: string
  visible: boolean
  content: unknown
}
