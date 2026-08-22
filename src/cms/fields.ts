/**
 * What each section type exposes to an editor.
 *
 * The admin UI reads this to draw every form: a section's editable surface is
 * declared once here, and **no per-section-type form code exists anywhere**.
 *
 * This module imports nothing but a type. Loading it never pulls in a section
 * component, the three.js orb, or anything else the public page needs — opening
 * the editor stays cheap. (The live-preview iframes deliberately do render real
 * components; that is a separate document.)
 */

import type { SectionContent, SectionType } from '@shared/content'

/* ------------------------------ field kinds ------------------------------ */

interface Base {
  /** key within the section's content object */
  key: string
  label: string
  /** the sentence under the input: what this field does, in an editor's words */
  hint?: string
}

export type Field =
  | (Base & { kind: 'text'; placeholder?: string })
  | (Base & { kind: 'textarea'; rows?: number })
  | (Base & { kind: 'image' })
  /** a bare path string; its description must survive the editor supplying the
   *  video as a link, so alt never rides beside it (spec §6.1) */
  | (Base & { kind: 'video' })
  | (Base & { kind: 'link' })
  | (Base & { kind: 'href' })
  | (Base & { kind: 'strings'; itemLabel: string; max?: number })
  | (Base & { kind: 'toggle'; onLabel?: string; offLabel?: string })
  | (Base & { kind: 'number'; min: number; max: number; unit?: string })
  | (Base & { kind: 'select'; options: { value: string; label: string }[] })
  | (Base & { kind: 'group'; fields: Field[] })
  | (Base & {
      kind: 'list'
      itemLabel: string
      fields: Field[]
      /** pinned length where the design depends on it */
      min?: number
      max?: number
    })

/** A settings field is a switch, a dropdown or a number — on an edit screen it
 *  belongs in the sticky rail, apart from the words. (design.md §9) */
export const isSetting = (field: Field): boolean =>
  field.kind === 'toggle' || field.kind === 'select' || field.kind === 'number'

/** Which shelf of the add menu a type sits on. */
export type Category =
  | 'Building blocks'
  | 'Content'
  | 'Lists & grids'
  | 'Conversion & closing'
  | 'Site-wide'

export const CATEGORIES: readonly Category[] = [
  'Building blocks',
  'Content',
  'Lists & grids',
  'Conversion & closing',
  'Site-wide',
]

export interface SectionMeta<T extends SectionType = SectionType> {
  /** what editors see instead of the type name */
  label: string
  description: string
  category: Category
  fields: Field[]
  /**
   * The `#id` its component sets, mirrored here because this module imports no
   * component. A test fails if the mirror drifts from the real `id`.
   */
  anchor?: string
  /** exposes copy but never internal layout, motion or timing (design.md §7) */
  sealed?: boolean
  /** scroll-sequence sections can't preview in an iframe */
  noLivePreview?: boolean
  previewImage?: string
  /**
   * The example content a freshly added section begins with, instead of `{}`.
   * Required: a new section must render immediately (so the editor edits words,
   * not a blank form) and the add menu previews a type by rendering this with
   * the real component. A test asserts every starter passes its own validator.
   */
  starter: SectionContent[T]
}

type Fields = { [T in SectionType]: SectionMeta<T> }

/* -------------------------- reusable field groups -------------------------- */

const HEADING: Field = { key: 'heading', label: 'Heading', kind: 'text' }
const LEAD: Field = {
  key: 'lead',
  label: 'Intro line',
  kind: 'textarea',
  rows: 2,
  hint: 'One or two sentences under the heading.',
}

export const SECTION_FIELDS: Fields = {
  hero: {
    label: 'Opening banner',
    description: 'The full-height opening of a page: big name, one line about it, and a scroll cue.',
    category: 'Building blocks',
    anchor: 'overview',
    fields: [
      { key: 'title', label: 'Name', kind: 'text', hint: 'The plain part of the big headline.' },
      {
        key: 'accent',
        label: 'Coloured tail',
        kind: 'text',
        hint: 'The end of the name, drawn in the coral gradient — e.g. “-ON”.',
      },
      { key: 'heading', label: 'Question or tagline', kind: 'text' },
      { key: 'intro', label: 'Opening paragraph', kind: 'textarea', rows: 3 },
      {
        key: 'showOrb',
        label: 'Animated orb',
        kind: 'toggle',
        onLabel: 'Showing',
        offLabel: 'Hidden',
        hint: 'The slowly-turning sphere behind the words.',
      },
      { key: 'scrollCue', label: 'Scroll cue', kind: 'text', hint: 'The small word above the line at the bottom.' },
    ],
    starter: {
      title: 'Claude',
      accent: '-ON',
      heading: 'What is Claude-ON?',
      intro:
        'A guided learning platform that teaches you Claude step by step, from beginner use to advanced.',
      showOrb: true,
      scrollCue: 'scroll',
    },
  },

  section_intro: {
    label: 'Chapter heading',
    description: 'Opens a band: a numbered chapter marker, a serif headline, and a guiding line.',
    category: 'Building blocks',
    fields: [
      { key: 'chapter', label: 'Chapter number', kind: 'text', hint: 'Shown large in coral — e.g. “01”.' },
      { key: 'kicker', label: 'Chapter label', kind: 'text', hint: 'Small tracked words after the rule.' },
      { key: 'title', label: 'Headline', kind: 'text' },
      LEAD,
      {
        key: 'anchorId',
        label: 'Web address anchor',
        kind: 'text',
        hint: 'Lets the menu jump here. Lowercase, no spaces — e.g. “products”.',
      },
    ],
    starter: {
      chapter: '01',
      kicker: 'the lineup',
      title: 'A new chapter',
      lead: 'One or two sentences that orient the reader before the detail starts.',
      anchorId: 'chapter',
    },
  },

  products_table: {
    label: 'Products table',
    description: 'A numbered table of products and where each one lives.',
    category: 'Lists & grids',
    fields: [
      HEADING,
      {
        key: 'columns',
        label: 'Column headers',
        kind: 'group',
        fields: [
          { key: 'index', label: 'Number column', kind: 'text' },
          { key: 'title', label: 'Name column', kind: 'text' },
          { key: 'where', label: 'Where column', kind: 'text' },
        ],
      },
      {
        key: 'rows',
        label: 'Rows',
        kind: 'list',
        itemLabel: 'Row',
        max: 100,
        fields: [
          { key: 'title', label: 'Name', kind: 'text' },
          { key: 'where', label: 'Where you find it', kind: 'text' },
        ],
      },
    ],
    starter: {
      heading: 'Claude Products Overview',
      columns: { index: '#', title: 'Page Title', where: 'Where' },
      rows: [
        { title: 'Claude.ai', where: '🖥️ claude.ai — Web, Mobile & Desktop App' },
        { title: 'Claude Code', where: '⌨️ Your terminal' },
      ],
    },
  },

  use_case_table: {
    label: '“Which one do I use” table',
    description: 'Two columns pairing a thing you want to do with the tool for it.',
    category: 'Lists & grids',
    fields: [
      HEADING,
      {
        key: 'columns',
        label: 'Column headers',
        kind: 'group',
        fields: [
          { key: 'want', label: 'Left column', kind: 'text' },
          { key: 'use', label: 'Right column', kind: 'text' },
        ],
      },
      {
        key: 'rows',
        label: 'Rows',
        kind: 'list',
        itemLabel: 'Row',
        max: 100,
        fields: [
          { key: 'want', label: 'When I want to…', kind: 'text' },
          { key: 'use', label: 'Use', kind: 'text' },
        ],
      },
    ],
    starter: {
      heading: 'What Claude should I use for…',
      columns: { want: 'When I want to…', use: 'Use' },
      rows: [
        { want: 'Chat, research, write, or get help with anything', use: '🖥️ Claude.ai' },
        { want: 'Write and ship code from the terminal', use: '⌨️ Claude Code' },
      ],
    },
  },

  ecosystem_map: {
    label: 'Ecosystem map',
    description: 'The animated diagram of how the Claude tools connect. You edit the words around it.',
    category: 'Content',
    // no anchor of its own: the chapter heading above it owns the #id
    sealed: true,
    noLivePreview: true,
    fields: [
      HEADING,
      { key: 'quote', label: 'Caption', kind: 'textarea', rows: 2 },
      {
        key: 'ascii',
        label: 'Text diagram',
        kind: 'textarea',
        rows: 8,
        hint: 'A plain-text fallback of the map. The drawn diagram itself is fixed and not editable here.',
      },
    ],
    starter: {
      heading: 'Ecosystem Map',
      quote: 'How Claude products connect and relate to each other.',
      ascii: '',
    },
  },

  knowledge_gallery: {
    label: 'Guide cards',
    description: 'Cards that open a deeper guide, split into a “start with” pair and the rest.',
    category: 'Lists & grids',
    // no anchor of its own: the chapter heading above it owns the #id
    fields: [
      { key: 'dbLabel', label: 'Collection name', kind: 'text', hint: 'Shown as “db / <name> — N pages”.' },
      { key: 'startWithLabel', label: 'First group label', kind: 'text' },
      { key: 'thenExploreLabel', label: 'Second group label', kind: 'text' },
      {
        key: 'cards',
        label: 'Cards',
        kind: 'list',
        itemLabel: 'Card',
        max: 24,
        fields: [
          { key: 'icon', label: 'Icon', kind: 'text', hint: 'A single emoji.' },
          { key: 'name', label: 'Name', kind: 'text' },
          { key: 'blurb', label: 'One-line description', kind: 'text' },
          { key: 'href', label: 'Opens', kind: 'href' },
          {
            key: 'status',
            label: 'Status',
            kind: 'select',
            options: [
              { value: 'Not started', label: 'Not started' },
              { value: 'In progress', label: 'In progress' },
              { value: 'Done', label: 'Done' },
            ],
          },
          {
            key: 'startWith',
            label: 'In the first group',
            kind: 'toggle',
            onLabel: 'Start here',
            offLabel: 'Then explore',
          },
        ],
      },
    ],
    starter: {
      dbLabel: 'what you need',
      startWithLabel: 'Start with',
      thenExploreLabel: 'Then explore',
      cards: [
        {
          icon: '💻',
          name: 'Claude Code',
          blurb: 'Open the hands-on guide for Claude Code.',
          href: '/claude-code',
          status: 'In progress',
          startWith: true,
        },
        {
          icon: '🖥️',
          name: 'Claude.ai',
          blurb: 'Open the hands-on guide for Claude.ai.',
          href: '/claude-ai',
          status: 'Not started',
          startWith: true,
        },
      ],
    },
  },

  card_grid: {
    label: 'Card grid',
    description: 'A grid of cards, each with an icon, a title, a line of copy and somewhere to go.',
    category: 'Lists & grids',
    fields: [
      HEADING,
      LEAD,
      { key: 'columns', label: 'Cards per row', kind: 'number', min: 1, max: 4, unit: 'across' },
      {
        key: 'hover',
        label: 'Pointer effect',
        kind: 'select',
        options: [
          { value: 'tilt', label: 'Tilt toward the pointer' },
          { value: 'lift', label: 'Lift on hover' },
          { value: 'none', label: 'None' },
        ],
      },
      {
        key: 'cards',
        label: 'Cards',
        kind: 'list',
        itemLabel: 'Card',
        max: 24,
        fields: [
          { key: 'icon', label: 'Icon', kind: 'text', hint: 'A single emoji.' },
          { key: 'title', label: 'Title', kind: 'text' },
          { key: 'body', label: 'Description', kind: 'textarea', rows: 2 },
          { key: 'href', label: 'Opens', kind: 'href' },
        ],
      },
    ],
    starter: {
      heading: 'What you get',
      lead: 'A short line about the set of cards below.',
      columns: 3,
      hover: 'tilt',
      cards: [
        { icon: '📘', title: 'First card', body: 'A sentence about this one.', href: '' },
        { icon: '🧭', title: 'Second card', body: 'A sentence about this one.', href: '' },
        { icon: '⚡', title: 'Third card', body: 'A sentence about this one.', href: '' },
      ],
    },
  },

  steps: {
    label: 'Numbered steps',
    description: 'An ordered walkthrough — each step numbered, titled and explained.',
    category: 'Content',
    fields: [
      HEADING,
      LEAD,
      {
        key: 'steps',
        label: 'Steps',
        kind: 'list',
        itemLabel: 'Step',
        max: 20,
        fields: [
          { key: 'title', label: 'Step title', kind: 'text' },
          { key: 'body', label: 'What happens', kind: 'textarea', rows: 2 },
        ],
      },
    ],
    starter: {
      heading: 'How it works',
      lead: 'Three steps from start to finish.',
      steps: [
        { title: 'Install it', body: 'One command in your terminal.' },
        { title: 'Point it at your project', body: 'Open the folder you want to work in.' },
        { title: 'Ask for what you want', body: 'Describe the change in plain words.' },
      ],
    },
  },

  stat_row: {
    label: 'Figures row',
    description: 'A row of big numbers with a label under each.',
    category: 'Content',
    fields: [
      HEADING,
      {
        key: 'stats',
        label: 'Figures',
        kind: 'list',
        itemLabel: 'Figure',
        min: 1,
        max: 8,
        fields: [
          { key: 'figure', label: 'The number', kind: 'text', hint: 'Shown large — e.g. “14” or “2×”.' },
          { key: 'label', label: 'What it counts', kind: 'text' },
        ],
      },
    ],
    starter: {
      heading: '',
      stats: [
        { figure: '14', label: 'section types' },
        { figure: '4', label: 'operations' },
        { figure: '1', label: 'source of truth' },
      ],
    },
  },

  callout: {
    label: 'Callout',
    description: 'A single highlighted note, optionally with a button.',
    category: 'Conversion & closing',
    fields: [
      { key: 'icon', label: 'Icon', kind: 'text', hint: 'A single emoji.' },
      { key: 'title', label: 'Title', kind: 'text' },
      { key: 'body', label: 'Body', kind: 'textarea', rows: 3 },
      {
        key: 'cta',
        label: 'Button',
        kind: 'link',
        hint: 'Needs both words and a destination — with only one, no button appears.',
      },
    ],
    starter: {
      icon: '❓',
      title: 'Something worth pausing on',
      body: 'A short note that deserves to stand apart from the surrounding copy.',
      cta: { label: 'Read more', href: '/' },
    },
  },

  reference_list: {
    label: 'Reference links',
    description: 'A collapsible list of numbered outside links.',
    category: 'Conversion & closing',
    // no anchor of its own: the chapter heading above it owns the #id
    fields: [
      { key: 'heading', label: 'Toggle title', kind: 'text' },
      { key: 'note', label: 'Note after each link', kind: 'text', hint: 'The same small grey line on every row.' },
      {
        key: 'references',
        label: 'Links',
        kind: 'list',
        itemLabel: 'Link',
        min: 1,
        max: 40,
        fields: [
          { key: 'label', label: 'Words', kind: 'text' },
          { key: 'href', label: 'Address', kind: 'href' },
        ],
      },
    ],
    starter: {
      heading: 'References',
      note: 'open the source',
      references: [{ label: 'anthropic.com', href: 'https://www.anthropic.com' }],
    },
  },

  idea_board: {
    label: 'Idea board',
    description: 'A collapsible scratchpad: tags, skills, open questions and screenshots.',
    category: 'Content',
    fields: [
      { key: 'heading', label: 'Toggle title', kind: 'text' },
      { key: 'tagsLabel', label: 'Tags heading', kind: 'text' },
      { key: 'tags', label: 'Tags', kind: 'strings', itemLabel: 'Tag', max: 40 },
      { key: 'skillsLabel', label: 'Skills heading', kind: 'text' },
      { key: 'skills', label: 'Skills', kind: 'strings', itemLabel: 'Skill', max: 40 },
      { key: 'questionsLabel', label: 'Questions heading', kind: 'text' },
      { key: 'questions', label: 'Questions', kind: 'strings', itemLabel: 'Question', max: 40 },
      {
        key: 'images',
        label: 'Screenshots',
        kind: 'list',
        itemLabel: 'Screenshot',
        max: 12,
        fields: [{ key: 'src', label: 'Picture', kind: 'image' }, { key: 'alt', label: 'Describe it', kind: 'text', hint: 'For people who can’t see it. Leave empty if it is decorative.' }],
      },
    ],
    starter: {
      heading: 'Ideas to do',
      tagsLabel: 'Some Tags',
      tags: ['/godmode', '/scout'],
      skillsLabel: 'Skills to add',
      skills: ['A skill worth building'],
      questionsLabel: 'Questions in mind',
      questions: ['What is the difference between a skill and an MCP?'],
      images: [],
    },
  },

  rich_text: {
    label: 'Imported page content',
    description:
      'A block of imported writing — headings, lists, code and quotes. Retitle, reorder or hide it; the writing itself is edited at the source.',
    category: 'Content',
    sealed: true,
    fields: [HEADING],
    starter: {
      heading: 'Imported content',
      blocks: [
        { type: 'paragraph', text: 'This block holds imported page content.' },
      ],
    },
  },

  nav: {
    label: 'Site menu',
    description: 'The floating bar at the top of every page. Site-wide — editing it changes all pages.',
    category: 'Site-wide',
    fields: [
      { key: 'wordmark', label: 'Name', kind: 'text' },
      { key: 'accent', label: 'Coloured tail', kind: 'text' },
      {
        key: 'links',
        label: 'Menu links',
        kind: 'list',
        itemLabel: 'Link',
        min: 1,
        max: 12,
        hint:
          'Keep these in the same order as the sections down the page: the bar highlights the link whose section you are reading, and it works that out by walking this list from the top. Hiding a section does not remove its link — take the link out here too.',
        fields: [
          { key: 'label', label: 'Words', kind: 'text' },
          { key: 'href', label: 'Goes to', kind: 'href' },
        ],
      },
      { key: 'showThemeToggle', label: 'Light/dark button', kind: 'toggle', onLabel: 'Showing', offLabel: 'Hidden' },
      { key: 'showAccount', label: 'Login / profile button', kind: 'toggle', onLabel: 'Showing', offLabel: 'Hidden' },
    ],
    starter: {
      wordmark: 'Claude',
      accent: '-ON',
      links: [
        { label: 'Overview', href: '/#overview' },
        { label: 'Products', href: '/#products' },
      ],
      showThemeToggle: true,
      showAccount: true,
    },
  },

  footer: {
    label: 'Site footer',
    description:
      'The closing band at the bottom of every page. Site-wide — editing it changes all pages.',
    category: 'Site-wide',
    fields: [
      {
        key: 'marquee',
        label: 'Drifting word',
        kind: 'text',
        hint: 'The oversized outline word that slides across the top. Leave empty to remove it.',
      },
      { key: 'note', label: 'Small line', kind: 'text' },
      {
        key: 'stamp',
        label: 'Stamp',
        kind: 'text',
        hint: 'The typewriter line on the right — e.g. a “last updated” note.',
      },
      {
        key: 'links',
        label: 'Footer links',
        kind: 'list',
        itemLabel: 'Link',
        max: 12,
        hint: 'A link needs both its words and a destination before it appears.',
        fields: [
          { key: 'label', label: 'Words', kind: 'text' },
          { key: 'href', label: 'Goes to', kind: 'href' },
        ],
      },
      {
        key: 'showBackToTop',
        label: 'Back-to-top button',
        kind: 'toggle',
        onLabel: 'Showing',
        offLabel: 'Hidden',
      },
    ],
    starter: {
      marquee: 'CLAUDE-ON',
      note: 'Claude-ON',
      stamp: '🗓️ LAST UPDATED — JUNE 2026',
      links: [],
      showBackToTop: true,
    },
  },
}

/* ------------------------------- add menu ------------------------------- */

/**
 * Off the add menu, but still schema'd so their edit forms can be drawn.
 * The nav and footer are site-wide chrome — adding one to a page would give it
 * a second bar or a second closing band.
 */
const NOT_ADDABLE: readonly SectionType[] = ['nav', 'footer']

export interface SectionChoice {
  type: SectionType
  label: string
  description: string
  category: Category
}

export const SECTION_CHOICES: SectionChoice[] = (
  Object.keys(SECTION_FIELDS) as SectionType[]
)
  .filter((type) => !NOT_ADDABLE.includes(type))
  .map((type) => ({
    type,
    label: SECTION_FIELDS[type].label,
    description: SECTION_FIELDS[type].description,
    category: SECTION_FIELDS[type].category,
  }))

export const isSectionType = (t: string): t is SectionType => t in SECTION_FIELDS

/** A fresh copy of a type's starter — never the shared object itself. */
export function starterFor(type: SectionType): SectionContent[SectionType] {
  return structuredClone(SECTION_FIELDS[type].starter)
}
