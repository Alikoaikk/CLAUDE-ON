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
  | 'Media'
  | 'Conversion & closing'
  | 'Site-wide'

export const CATEGORIES: readonly Category[] = [
  'Building blocks',
  'Content',
  'Lists & grids',
  'Media',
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
const EYEBROW: Field = {
  key: 'eyebrow',
  label: 'Small line above',
  kind: 'text',
  hint: 'A few tracked words in coral. Leave empty to remove it.',
}
const LEAD: Field = {
  key: 'lead',
  label: 'Intro line',
  kind: 'textarea',
  rows: 2,
  hint: 'One or two sentences under the heading.',
}

const ALT: Field = {
  key: 'alt',
  label: 'Describe it',
  kind: 'text',
  hint: 'For people who can’t see it. Leave empty if it is decorative.',
}

/**
 * A picture where the content shape is a whole `MediaRef`, not a path.
 *
 * The bare `image` kind binds the `src` **string** (decision log §14.6), which
 * is right when the shape stores a string — `logo_strip`'s logos — and wrong
 * when it stores the `{src, alt}` pair. A `group` writes the pair, so the form
 * and the validator agree; without it the form would save a string where the
 * validator expects an object and the section would quietly stop appearing.
 */
const picture = (key: string, label: string, hint?: string): Field => ({
  key,
  label,
  kind: 'group',
  ...(hint ? { hint } : {}),
  fields: [{ key: 'src', label: 'Picture', kind: 'image' }, ALT],
})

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

  media_feature: {
    label: 'Picture and words',
    description: 'A picture beside a block of writing, with the picture on whichever side you choose.',
    category: 'Media',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text', hint: 'A few tracked words in coral. Leave empty to remove it.' },
      HEADING,
      { key: 'body', label: 'Writing', kind: 'textarea', rows: 5 },
      {
        key: 'bullets',
        label: 'Supporting points',
        kind: 'strings',
        itemLabel: 'Point',
        max: 8,
        hint: 'Short lines under the writing. They are not numbered — they are points, not steps.',
      },
      picture('image', 'Picture', 'This block needs a picture. Without one it does not appear.'),
      {
        key: 'mediaSide',
        label: 'Picture sits',
        kind: 'select',
        options: [
          { value: 'right', label: 'On the right' },
          { value: 'left', label: 'On the left' },
        ],
        hint: 'On a phone the picture is always first, whichever you choose.',
      },
      { key: 'cta', label: 'Button', kind: 'link', hint: 'Needs both words and a destination — with only one, no button appears.' },
    ],
    starter: {
      eyebrow: 'how it works',
      heading: 'Everything in one place',
      body: 'A paragraph or two about what this picture is showing, and why it matters to the person reading.',
      image: { src: '/assets/agents-md.png', alt: 'An AGENTS.md file open in an editor' },
      mediaSide: 'right',
      bullets: ['A short supporting point', 'And another one'],
      cta: { label: 'Read more', href: '/' },
    },
  },

  text_block: {
    label: 'Writing',
    description: 'A block of plain writing. Blank lines start a new paragraph; lines that start with "- " make a list.',
    category: 'Content',
    fields: [
      HEADING,
      {
        key: 'body',
        label: 'Writing',
        kind: 'textarea',
        rows: 10,
        hint: 'Leave a blank line between paragraphs. Start every line of a paragraph with "- " for bullets, or "1. " for numbered steps. **Two stars** makes bold, `backticks` make code, and [words](/page) makes a link.',
      },
      {
        key: 'align',
        label: 'Set the words',
        kind: 'select',
        options: [
          { value: 'left', label: 'From the left' },
          { value: 'center', label: 'Down the middle' },
        ],
      },
    ],
    starter: {
      heading: 'About this',
      body: 'The opening paragraph is set a little larger, the way a printed article opens.\n\nEvery paragraph after it is body text. Leave a blank line between them, and use **bold** or `code` where it helps.\n\n- A paragraph of lines that start with a dash\n- becomes a list',
      align: 'left',
    },
  },

  faq: {
    label: 'Questions and answers',
    description: 'A list of questions that open to reveal their answers.',
    category: 'Content',
    fields: [
      HEADING,
      LEAD,
      {
        key: 'items',
        label: 'Questions',
        kind: 'list',
        itemLabel: 'Question',
        min: 1,
        max: 40,
        fields: [
          { key: 'question', label: 'Question', kind: 'text' },
          {
            key: 'answer',
            label: 'Answer',
            kind: 'textarea',
            rows: 3,
            hint: '**Two stars** makes bold, `backticks` make code, [words](/page) makes a link.',
          },
        ],
      },
    ],
    starter: {
      heading: 'Questions people ask',
      lead: '',
      items: [
        { question: 'Do I need to know how to code?', answer: 'No. Start at the beginning and work down the page.' },
        { question: 'How long does this take?', answer: 'About an hour to get going, then as long as you like.' },
      ],
    },
  },

  timeline: {
    label: 'Timeline',
    description: 'Dated milestones down a line, in the order they happened.',
    category: 'Content',
    fields: [
      HEADING,
      LEAD,
      {
        key: 'entries',
        label: 'Entries',
        kind: 'list',
        itemLabel: 'Entry',
        min: 1,
        max: 40,
        hint: 'Put these in the order you want them read — top to bottom is the order on the page.',
        fields: [
          { key: 'date', label: 'When', kind: 'text', hint: 'Shown in the typewriter face beside the line — e.g. “June 2026”.' },
          { key: 'title', label: 'What happened', kind: 'text' },
          { key: 'body', label: 'More about it', kind: 'textarea', rows: 2 },
        ],
      },
    ],
    starter: {
      heading: 'How we got here',
      lead: '',
      entries: [
        { date: 'March 2026', title: 'The first version', body: 'Where it started.' },
        { date: 'June 2026', title: 'Opened to everyone', body: 'What changed.' },
      ],
    },
  },

  code_sample: {
    label: 'Code',
    description: 'A block of code with its own title bar and a copy button.',
    category: 'Content',
    fields: [
      HEADING,
      LEAD,
      { key: 'filename', label: 'File name', kind: 'text', hint: 'The caption on the block — e.g. “src/index.ts”. Leave empty to remove it.' },
      {
        key: 'lang',
        label: 'Language',
        kind: 'select',
        options: [
          { value: 'bash', label: 'Terminal' },
          { value: 'ts', label: 'TypeScript' },
          { value: 'tsx', label: 'TypeScript + React' },
          { value: 'js', label: 'JavaScript' },
          { value: 'json', label: 'JSON' },
          { value: 'python', label: 'Python' },
          { value: 'md', label: 'Markdown' },
          { value: 'text', label: 'Plain text' },
        ],
      },
      {
        key: 'code',
        label: 'The code',
        kind: 'textarea',
        rows: 12,
        hint: 'Pasted exactly as it is — spacing and indentation are kept.',
      },
    ],
    starter: {
      heading: 'Install it',
      lead: '',
      filename: '',
      lang: 'bash',
      code: 'npm install -g @anthropic-ai/claude-code\nclaude',
    },
  },

  quote: {
    label: 'Quote',
    description: 'One quotation set large, with who said it.',
    category: 'Conversion & closing',
    fields: [
      { key: 'quote', label: 'The quotation', kind: 'textarea', rows: 4, hint: 'Without quotation marks — the block draws its own.' },
      { key: 'attribution', label: 'Who said it', kind: 'text' },
      { key: 'role', label: 'What they do', kind: 'text' },
      picture('portrait', 'Their picture', 'Optional. Shown as a small circle beside their name.'),
    ],
    starter: {
      quote: 'It changed how the whole team works, and it took an afternoon to learn.',
      attribution: 'A person who used it',
      role: 'Their job, somewhere',
      portrait: { src: '', alt: '' },
    },
  },

  logo_strip: {
    label: 'Logo strip',
    description: 'A row of names or logos. Each one shows its name when it has no picture.',
    category: 'Conversion & closing',
    fields: [
      { key: 'heading', label: 'Small line above', kind: 'text', hint: 'A few tracked words. Leave empty to remove it.' },
      {
        key: 'logos',
        label: 'Names and logos',
        kind: 'list',
        itemLabel: 'Logo',
        min: 1,
        max: 24,
        hint: 'A name is always required — it is what a screen reader says, and what shows when there is no picture.',
        fields: [
          { key: 'label', label: 'Name', kind: 'text' },
          { key: 'src', label: 'Picture', kind: 'image', hint: 'Optional. With no picture, the name is drawn instead.' },
          { key: 'href', label: 'Opens', kind: 'href' },
        ],
      },
      {
        key: 'drift',
        label: 'Slide sideways',
        kind: 'toggle',
        onLabel: 'Drifting',
        offLabel: 'Still',
        hint: 'A slow sideways drift, like the word in the footer. Held still for readers who ask for less movement.',
      },
    ],
    starter: {
      heading: 'used by teams at',
      logos: [
        { src: '', label: 'Northwind', href: '' },
        { src: '', label: 'Contoso', href: '' },
        { src: '', label: 'Initech', href: '' },
        { src: '', label: 'Umbrella', href: '' },
      ],
      drift: false,
    },
  },

  pricing_table: {
    label: 'Plans',
    description: 'Side-by-side plans, each with a price and what it includes.',
    category: 'Conversion & closing',
    fields: [
      HEADING,
      LEAD,
      { key: 'note', label: 'Small print', kind: 'text', hint: 'One line under the plans — e.g. what tax is included.' },
      {
        key: 'plans',
        label: 'Plans',
        kind: 'list',
        itemLabel: 'Plan',
        min: 1,
        max: 6,
        fields: [
          { key: 'name', label: 'Plan name', kind: 'text' },
          { key: 'price', label: 'Price', kind: 'text', hint: 'Shown large — e.g. “$20” or “Free”.' },
          { key: 'cadence', label: 'Per what', kind: 'text', hint: 'The small line beside the price — e.g. “per month”.' },
          { key: 'body', label: 'Who it is for', kind: 'textarea', rows: 2 },
          { key: 'features', label: 'What is included', kind: 'strings', itemLabel: 'Line', max: 20 },
          { key: 'cta', label: 'Button', kind: 'link', hint: 'Needs both words and a destination.' },
          {
            key: 'featured',
            label: 'Mark this one out',
            kind: 'toggle',
            onLabel: 'Highlighted',
            offLabel: 'Normal',
            hint: 'Draws a coral outline round it. Use it on one plan only.',
          },
        ],
      },
    ],
    starter: {
      heading: 'Plans',
      lead: 'Start free. Move up when you need to.',
      note: '',
      plans: [
        {
          name: 'Free',
          price: '$0',
          cadence: 'to start',
          body: 'For trying it out.',
          features: ['The basics', 'One project'],
          cta: { label: 'Start free', href: '/' },
          featured: false,
        },
        {
          name: 'Pro',
          price: '$20',
          cadence: 'per month',
          body: 'For people using it every day.',
          features: ['Everything in Free', 'Unlimited projects', 'Priority help'],
          cta: { label: 'Go Pro', href: '/' },
          featured: true,
        },
      ],
    },
  },

  cta_banner: {
    label: 'Closing banner',
    description: 'The band at the end of a page that asks the reader to do one thing.',
    category: 'Conversion & closing',
    fields: [
      { key: 'eyebrow', label: 'Small line above', kind: 'text' },
      { key: 'heading', label: 'The ask', kind: 'text', hint: 'This block needs it. Without it, the band does not appear.' },
      { key: 'body', label: 'One line more', kind: 'textarea', rows: 2 },
      { key: 'primary', label: 'Main button', kind: 'link', hint: 'Needs both words and a destination.' },
      { key: 'secondary', label: 'Second button', kind: 'link', hint: 'Optional. The quieter of the two.' },
    ],
    starter: {
      eyebrow: 'ready when you are',
      heading: 'Start with the first guide',
      body: 'It takes about ten minutes and you can stop whenever you like.',
      primary: { label: 'Start learning', href: '/' },
      secondary: { label: 'See everything', href: '/' },
    },
  },

  gallery: {
    label: 'Picture grid',
    description: 'A grid of pictures. Clicking one opens it full-screen.',
    category: 'Media',
    fields: [
      HEADING,
      LEAD,
      { key: 'columns', label: 'Pictures per row', kind: 'number', min: 2, max: 4, unit: 'across' },
      {
        key: 'images',
        label: 'Pictures',
        kind: 'list',
        itemLabel: 'Picture',
        min: 1,
        max: 40,
        fields: [{ key: 'src', label: 'Picture', kind: 'image' }, ALT],
      },
    ],
    starter: {
      heading: 'A look around',
      lead: '',
      columns: 3,
      images: [
        { src: '/assets/agents-md.png', alt: 'An AGENTS.md file open in an editor' },
        { src: '/assets/obsidian-with-claude-code.jpg', alt: 'Obsidian open beside a terminal' },
        { src: '/assets/screenshot-2026-06-08.png', alt: 'A screenshot of the site' },
      ],
    },
  },

  video_embed: {
    label: 'Video',
    description: 'A video that plays on the page. Send an MP4 or WEBM from your computer.',
    category: 'Media',
    fields: [
      HEADING,
      LEAD,
      { key: 'src', label: 'Video', kind: 'video', hint: 'This block needs one. MP4 or WEBM — other kinds will not play.' },
      picture('poster', 'Still picture', 'Shown before it plays. Optional.'),
      { key: 'caption', label: 'Caption', kind: 'text', hint: 'A line under the video.' },
      {
        key: 'ambient',
        label: 'Play by itself',
        kind: 'toggle',
        onLabel: 'Loops silently',
        offLabel: 'Reader presses play',
        hint: 'A silent looping clip with no controls. Readers who ask for less movement get the controls instead.',
      },
    ],
    starter: {
      heading: 'See it working',
      lead: '',
      src: '/uploads/example.mp4',
      poster: { src: '/assets/screenshot-2026-06-08.png', alt: '' },
      caption: 'A short walk through the basics.',
      ambient: false,
    },
  },

  feature_list: {
    label: 'Spec list',
    description: 'A plain grid of features — a mark, a name and a note. No cards.',
    category: 'Lists & grids',
    fields: [
      HEADING,
      LEAD,
      { key: 'columns', label: 'Per row', kind: 'number', min: 1, max: 3, unit: 'across' },
      {
        key: 'items',
        label: 'Features',
        kind: 'list',
        itemLabel: 'Feature',
        min: 1,
        max: 24,
        fields: [
          { key: 'icon', label: 'Mark', kind: 'text', hint: 'A single emoji.' },
          { key: 'title', label: 'Name', kind: 'text' },
          { key: 'body', label: 'Note', kind: 'textarea', rows: 2 },
        ],
      },
    ],
    starter: {
      heading: 'What’s included',
      lead: '',
      columns: 3,
      items: [
        { icon: '⚡', title: 'Fast', body: 'A sentence about this one.' },
        { icon: '🔒', title: 'Private', body: 'A sentence about this one.' },
        { icon: '🧩', title: 'Extensible', body: 'A sentence about this one.' },
      ],
    },
  },

  team_grid: {
    label: 'People',
    description: 'A grid of people, each with a picture, a name and what they do.',
    category: 'Lists & grids',
    fields: [
      HEADING,
      LEAD,
      {
        key: 'people',
        label: 'People',
        kind: 'list',
        itemLabel: 'Person',
        min: 1,
        max: 24,
        fields: [
          { key: 'name', label: 'Name', kind: 'text' },
          { key: 'role', label: 'What they do', kind: 'text' },
          { key: 'bio', label: 'A line about them', kind: 'textarea', rows: 2 },
          picture('photo', 'Picture', 'Optional. With no picture, their first initial is drawn instead.'),
          { key: 'href', label: 'Opens', kind: 'href' },
        ],
      },
    ],
    starter: {
      heading: 'Who made this',
      lead: '',
      people: [
        { photo: { src: '', alt: '' }, name: 'A. Person', role: 'Design', bio: 'A line about what they work on.', href: '' },
        { photo: { src: '', alt: '' }, name: 'B. Person', role: 'Engineering', bio: 'A line about what they work on.', href: '' },
        { photo: { src: '', alt: '' }, name: 'C. Person', role: 'Writing', bio: 'A line about what they work on.', href: '' },
      ],
    },
  },

  lesson_path: {
    label: 'Lesson path',
    description:
      'The course as a path: lessons grouped into stages, each ticking itself off as a reader finishes it.',
    category: 'Lists & grids',
    // The spine, the alternating sides and the progress line are generated from
    // the number of lessons, so they cannot be posed by hand — but every word
    // on it is yours. (design.md: sealed means fixed structure, not one field.)
    sealed: true,
    fields: [
      EYEBROW,
      HEADING,
      LEAD,
      {
        key: 'phases',
        label: 'Stages',
        kind: 'list',
        itemLabel: 'Stage',
        min: 1,
        max: 8,
        hint: 'Groups of lessons. The numbering runs straight through them, so a reader always knows where they are.',
        fields: [
          { key: 'label', label: 'Stage name', kind: 'text' },
          { key: 'hint', label: 'What this stage is for', kind: 'text' },
          {
            key: 'lessons',
            label: 'Lessons',
            kind: 'list',
            itemLabel: 'Lesson',
            min: 1,
            max: 24,
            fields: [
              { key: 'title', label: 'Lesson name', kind: 'text' },
              { key: 'blurb', label: 'One line about it', kind: 'textarea', rows: 2 },
              { key: 'href', label: 'Opens', kind: 'href' },
              {
                key: 'progressId',
                label: 'Progress name',
                kind: 'text',
                hint: 'How this lesson is remembered as finished. Keep it as it is — changing it forgets everyone who has already done it. Leave empty for a lesson nobody ticks off.',
              },
            ],
          },
        ],
      },
    ],
    starter: {
      eyebrow: 'the path',
      heading: 'Learn it, step by step',
      lead: 'Follow the path top to bottom, or jump to any lesson.',
      phases: [
        {
          label: 'Start here',
          hint: 'The first thing to do.',
          lessons: [
            {
              title: 'First lesson',
              blurb: 'One line about what this lesson covers.',
              href: '',
              progressId: '',
            },
          ],
        },
      ],
    },
  },

  progress_marker: {
    label: 'Mark as done',
    description:
      'The row that ends a lesson, where a reader ticks it off. Nothing appears until it has a progress name.',
    category: 'Content',
    fields: [
      { key: 'label', label: 'The sentence beside the buttons', kind: 'text' },
      {
        key: 'signedOutLabel',
        label: 'What a signed-out reader sees',
        kind: 'text',
        hint: 'Shown as a link to the sign-in page, because progress is saved to an account.',
      },
      {
        key: 'progressId',
        label: 'Progress name',
        kind: 'text',
        hint: 'How this page is remembered as finished. Usually the same as the page address. Without it this block does not appear at all — there would be nothing to record against.',
      },
    ],
    starter: {
      label: 'Mark this lesson once you have finished it.',
      signedOutLabel: 'Sign in to save progress',
      progressId: 'a-lesson',
    },
  },

  install_steps: {
    label: 'Setup steps',
    description: 'Numbered steps that carry commands to copy, each with its own label.',
    category: 'Content',
    fields: [
      HEADING,
      LEAD,
      {
        key: 'steps',
        label: 'Steps',
        kind: 'list',
        itemLabel: 'Step',
        min: 1,
        max: 20,
        fields: [
          { key: 'title', label: 'Step title', kind: 'text' },
          { key: 'body', label: 'What to do', kind: 'textarea', rows: 2 },
          {
            key: 'blocks',
            label: 'Commands',
            kind: 'list',
            itemLabel: 'Command',
            max: 6,
            hint: 'A step can carry more than one — one per operating system, say.',
            fields: [
              {
                key: 'label',
                label: 'Label',
                kind: 'text',
                hint: 'The caption above it, e.g. “macOS · Linux”.',
              },
              {
                key: 'code',
                label: 'The command',
                kind: 'textarea',
                rows: 2,
                hint: 'Copied exactly as typed, spaces and all. An empty one is left out.',
              },
              {
                key: 'lang',
                label: 'Kind',
                kind: 'text',
                hint: 'Shown on the title bar — “bash”, “powershell”. Left as “bash” if empty.',
              },
            ],
          },
          { key: 'note', label: 'Aside', kind: 'text', hint: 'A quieter line under the commands.' },
        ],
      },
    ],
    starter: {
      heading: 'Get set up',
      lead: 'Three steps, about three minutes.',
      steps: [
        {
          title: 'Install it',
          body: 'Open your terminal and paste the line for your operating system.',
          note: '',
          blocks: [{ label: 'macOS · Linux', code: 'the install command', lang: 'bash' }],
        },
        {
          title: 'Sign in',
          body: 'Start it, then log in when it asks.',
          note: '',
          blocks: [{ label: '', code: 'the command that starts it', lang: 'bash' }],
        },
      ],
    },
  },

  model_matrix: {
    label: 'Model line-up',
    description: 'The models side by side — what each one is for, and what it is best at.',
    category: 'Lists & grids',
    // The comparison reads as one grid: the cards must stay the same shape as
    // each other, so their layout is not an editor's to pose.
    sealed: true,
    fields: [
      EYEBROW,
      HEADING,
      LEAD,
      {
        key: 'models',
        label: 'Models',
        kind: 'list',
        itemLabel: 'Model',
        min: 1,
        max: 8,
        fields: [
          { key: 'name', label: 'Name', kind: 'text' },
          { key: 'family', label: 'Family', kind: 'text', hint: 'Set small under the name.' },
          { key: 'tagline', label: 'One line about it', kind: 'textarea', rows: 2 },
          {
            key: 'badge',
            label: 'Corner note',
            kind: 'text',
            hint: 'A word or two — “fastest”, “recommended”. Leave empty for none.',
          },
          {
            key: 'context',
            label: 'How much it reads at once',
            kind: 'text',
            hint: 'Written however you want it to appear, e.g. “200K tokens”.',
          },
          {
            key: 'strengths',
            label: 'Good at',
            kind: 'strings',
            itemLabel: 'Strength',
            max: 8,
          },
          { key: 'bestFor', label: 'Best for', kind: 'text' },
          { key: 'href', label: 'Opens', kind: 'href' },
        ],
      },
    ],
    starter: {
      eyebrow: 'the line-up',
      heading: 'Which model to use',
      lead: 'What each one is for, side by side.',
      models: [
        {
          name: 'The everyday model',
          family: 'Model family',
          tagline: 'One line about when to reach for this one.',
          badge: 'recommended',
          context: 'How much it reads at once',
          strengths: ['What it is good at', 'And another thing'],
          bestFor: 'The work it suits best',
          href: '',
        },
        {
          name: 'The fast model',
          family: 'Model family',
          tagline: 'One line about when to reach for this one.',
          badge: 'fastest',
          context: 'How much it reads at once',
          strengths: ['What it is good at'],
          bestFor: 'The work it suits best',
          href: '',
        },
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

/* ------------------------- the page's own properties ------------------------- */

/**
 * The page-level properties, as field schemas — so the page rail is drawn the
 * same way every other form in this editor is, and adding a property is a data
 * change rather than new form code.
 *
 * They are split into the three questions an editor actually asks, because a
 * single rail of eleven inputs reads as a settings dump: where does this page
 * live, how does it look when shared, and is it in the menu.
 *
 * `parent` is the one that cannot be static — its options are the other pages,
 * which only exist at runtime — so the whole set is built by a function.
 */
export interface PageFieldGroup {
  /** the card's heading in the rail */
  label: string
  fields: Field[]
}

/** A page that could be a parent: everything except the page being edited. */
export interface ParentChoice {
  slug: string
  title: string
}

export function pageFieldGroups(candidates: readonly ParentChoice[]): PageFieldGroup[] {
  return [
    {
      label: 'Where it lives',
      fields: [
        {
          key: 'layout',
          label: 'Layout',
          kind: 'select',
          hint: 'A normal page carries the site menu and the closing band. A lesson page carries a breadcrumb, its own header and a reading progress line instead — use it for anything inside a course.',
          options: [
            { value: '', label: 'Normal page' },
            { value: 'lesson', label: 'Lesson page' },
          ],
        },
        {
          key: 'parent',
          label: 'Sits under',
          kind: 'select',
          hint: 'Putting a page under another one MOVES its web address to /parent/this-page, and it stops answering at its old one. Links pointing at the old address will not be found for you.',
          options: [
            { value: '', label: 'Nothing — it is a top-level page' },
            ...candidates.map((p) => ({ value: p.slug, label: `${p.title} (/${p.slug})` })),
          ],
        },
        {
          key: 'icon',
          label: 'Header symbol',
          kind: 'text',
          hint: 'One emoji, shown beside the title on a lesson page. Ignored on a normal page.',
        },
        {
          key: 'showToc',
          label: 'Show “on this page”',
          kind: 'toggle',
          onLabel: 'Show the contents rail',
          offLabel: 'No contents rail',
          hint: 'A list of the page’s own headings, down the side. Worth it on a long lesson, noise on a short one.',
        },
        {
          key: 'progressId',
          label: 'Progress name',
          kind: 'text',
          hint: 'Fill this in and the page becomes something a reader can tick off. It is remembered against their account, so once set it must never be changed — changing it erases everyone’s record of finishing this page. Leave empty for a page that is not part of the course.',
        },
      ],
    },
    {
      label: 'Search & sharing',
      fields: [
        {
          key: 'metaTitle',
          label: 'Title for search and tabs',
          kind: 'text',
          hint: 'Used instead of the page name in the browser tab and in search results. Leave empty to use the page name — worth setting when the name reads well as a heading but poorly on its own.',
        },
        {
          key: 'socialImage',
          label: 'Picture when shared',
          kind: 'image',
          hint: 'Shown when someone pastes a link to this page into a chat. Leave empty to use the site-wide one.',
        },
      ],
    },
    {
      label: 'In the menu',
      fields: [
        {
          key: 'inNav',
          label: 'Show in the site menu',
          kind: 'toggle',
          onLabel: 'In the menu',
          offLabel: 'Not in the menu',
          hint: 'Off by default. A page can be perfectly reachable without sitting in the bar.',
        },
        {
          key: 'navLabel',
          label: 'Words in the menu',
          kind: 'text',
          hint: 'Leave empty to use the page name. Menus want short words.',
        },
        {
          key: 'navOrder',
          label: 'Position',
          kind: 'number',
          min: 0,
          max: 999,
          hint: 'Low numbers come first. Pages sharing a number fall back to their name.',
        },
      ],
    },
  ]
}
