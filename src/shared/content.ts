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

/** Which side of a media feature the picture sits on. */
export type MediaSide = 'left' | 'right'
export const MEDIA_SIDES: readonly MediaSide[] = ['left', 'right']

/**
 * How a page is framed.
 *
 * `site` is the front-of-site layout: the shared bar above the bands and the
 * shared footer below them. `lesson` is the reading layout used by anything
 * inside a course — a breadcrumb rail, the page's own header, and a reading
 * progress line — so a curriculum page is a CMS page like any other rather
 * than a hand-built component. Absent = `site`.
 */
export type PageLayout = 'site' | 'lesson'
export const PAGE_LAYOUTS: readonly PageLayout[] = ['site', 'lesson']

/** How a written block sets its own words. Centred copy stays narrow by force. */
export type TextAlign = 'left' | 'center'
export const TEXT_ALIGNS: readonly TextAlign[] = ['left', 'center']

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
 * The section types. 32 today.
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
  | 'media_feature'
  | 'text_block'
  | 'faq'
  | 'timeline'
  | 'code_sample'
  | 'quote'
  | 'logo_strip'
  | 'pricing_table'
  | 'cta_banner'
  | 'gallery'
  | 'video_embed'
  | 'feature_list'
  | 'team_grid'
  | 'lesson_path'
  | 'progress_marker'
  | 'install_steps'
  | 'model_matrix'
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

  media_feature: {
    /** the small tracked line above the heading */
    eyebrow: string
    heading: string
    body: string
    image: MediaRef
    /** which side the picture sits on; the words take the other */
    mediaSide: MediaSide
    /** short supporting points under the body */
    bullets: string[]
    cta?: LinkRef
  }

  text_block: {
    heading: string
    /** blank lines separate paragraphs; `**bold**` and `` `code` `` are honoured */
    body: string
    align: TextAlign
  }

  faq: {
    heading: string
    lead: string
    /** questions are not a sequence, so they are never numbered */
    items: { question: string; answer: string }[]
  }

  timeline: {
    heading: string
    lead: string
    /** ordered because chronology is the information; `date` is set in mono */
    entries: { date: string; title: string; body: string }[]
  }

  code_sample: {
    heading: string
    lead: string
    /** the caption on the block's title bar — usually a filename */
    filename: string
    lang: string
    code: string
  }

  quote: {
    quote: string
    attribution: string
    role: string
    portrait: MediaRef
  }

  logo_strip: {
    heading: string
    /** `label` is both the alt text and the wordmark shown when `src` is empty,
     *  so a logo can never be unlabelled */
    logos: { src: string; label: string; href: string }[]
    /** drift the strip sideways, the footer marquee's motion */
    drift: boolean
  }

  pricing_table: {
    heading: string
    lead: string
    note: string
    plans: {
      name: string
      price: string
      /** the small line beside the price, e.g. "per month" */
      cadence: string
      body: string
      features: string[]
      cta?: LinkRef
      /** the highlighted plan — a coral hairline, never a different colour */
      featured: boolean
    }[]
  }

  cta_banner: {
    eyebrow: string
    heading: string
    body: string
    primary?: LinkRef
    secondary?: LinkRef
  }

  gallery: {
    heading: string
    lead: string
    columns: number
    images: MediaRef[]
  }

  video_embed: {
    heading: string
    lead: string
    /** an uploaded `/uploads/*.mp4|webm`, or a direct link to one */
    src: string
    /** the still shown before it plays */
    poster: MediaRef
    caption: string
    /** muted, looping, no controls — an ambient clip rather than a film */
    ambient: boolean
  }

  feature_list: {
    heading: string
    lead: string
    columns: number
    /** a spec list, not cards: a mark, a label and a note */
    items: { icon: string; title: string; body: string }[]
  }

  team_grid: {
    heading: string
    lead: string
    people: { photo: MediaRef; name: string; role: string; bio: string; href: string }[]
  }

  lesson_path: {
    eyebrow: string
    heading: string
    lead: string
    /**
     * The course, grouped. The groups are presentation; the sequence is the
     * information, so lessons are read in the order they are stored and the
     * numbering runs unbroken across group boundaries.
     */
    phases: {
      label: string
      hint: string
      lessons: {
        title: string
        blurb: string
        href: string
        /**
         * The id this lesson's completion is stored against — a row in the
         * reader's progress table, deliberately independent of `href` so
         * moving a lesson's address never erases who finished it. Empty means
         * the lesson is not something anyone can tick off.
         */
        progressId: string
      }[]
    }[]
  }

  progress_marker: {
    /** the sentence beside the buttons */
    label: string
    /** what a signed-out reader sees instead, as a link to the sign-in page */
    signedOutLabel: string
    /** the id this page's completion is stored against; required — see PARSERS */
    progressId: string
  }

  install_steps: {
    heading: string
    lead: string
    steps: {
      title: string
      body: string
      /** the quieter aside under the commands */
      note: string
      /** `lang` is the caption on the block's title bar, not a highlighter */
      blocks: { label: string; code: string; lang: string }[]
    }[]
  }

  model_matrix: {
    eyebrow: string
    heading: string
    lead: string
    models: {
      name: string
      /** the family it belongs to, set small under the name */
      family: string
      tagline: string
      /** a word or two in the corner — "fastest", "recommended" */
      badge: string
      /** how much it can read at once, set in the data face */
      context: string
      strengths: string[]
      bestFor: string
      href: string
    }[]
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

/**
 * The page-level properties an editor sets in the page's own rail, as opposed
 * to the properties of a section row inside it.
 *
 * Declared once and spread into both `Page` and `StoredPage`, so the stored
 * shape and the rendered shape cannot drift apart. Every one is optional and
 * **stored as absence**, the same rule the row properties follow: a page that
 * never touched these is byte-identical to one saved before they existed,
 * which is what removes the migration.
 */
export interface PageProperties {
  /** page-level animation switch; absent = on */
  reveal?: boolean

  /** how the page is framed; absent = `site` */
  layout?: PageLayout
  /**
   * The slug of the page this one sits under. A page with a parent answers at
   * `/<parent>/<slug>` and is NOT served at `/<slug>` — one page, one address.
   * It is also what the lesson layout draws its breadcrumb from.
   */
  parent?: string
  /** the glyph in the lesson header */
  icon?: string
  /**
   * The id this page reports progress against. It is deliberately separate
   * from the slug: these ids are rows in someone's Supabase progress table, so
   * renaming a page's address must not erase what they have finished.
   */
  progressId?: string
  /** the "On this page" rail on a lesson; absent = off */
  showToc?: boolean

  /** overrides `title` in the browser tab and in a shared link; absent = use `title` */
  metaTitle?: string
  /** the picture a shared link shows; absent = the site-wide default */
  socialImage?: string

  /** offer this page in the site menu; absent = off */
  inNav?: boolean
  /** its words in the menu; absent = use `title` */
  navLabel?: string
  /** its position in the menu, low first; absent = after every numbered one */
  navOrder?: number
}

/**
 * Every page-property key, in one list.
 *
 * The store deletes all of them before writing the validated set back — walking
 * the incoming object instead would leave a cleared property on disk forever —
 * and the bundle emitter copies exactly these through. A test pins the emitter's
 * copy against this one, so a property added here cannot be silently dropped on
 * the way to the public site.
 *
 * `satisfies` makes the compiler reject a key that is not a real property; the
 * test covers the other direction, a property missing from the list.
 */
export const PAGE_PROPERTY_KEYS = [
  'reveal',
  'layout',
  'parent',
  'icon',
  'progressId',
  'showToc',
  'metaTitle',
  'socialImage',
  'inNav',
  'navLabel',
  'navOrder',
] as const satisfies readonly (keyof PageProperties)[]

/** A page, ready to render: visible sections only, sorted, each blob validated. */
export interface Page extends PageProperties {
  slug: string
  title: string
  description: string
  published: boolean
  sections: Section[]
}

/** A page exactly as stored — hidden sections included, nothing validated. */
export interface StoredPage extends PageProperties {
  slug: string
  title: string
  description: string
  published: boolean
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
