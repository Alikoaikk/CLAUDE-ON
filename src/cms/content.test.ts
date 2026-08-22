import { describe, expect, it } from 'vitest'
import { PARSERS, parseContent, parseSection, sectionRenders } from './content'
import { SECTION_FIELDS } from './fields'
import type { Field } from './fields'
import type { SectionType } from '@shared/content'

const TYPES = Object.keys(SECTION_FIELDS) as SectionType[]

describe('the section boundary', () => {
  it('drops a section whose type this build does not know', () => {
    expect(parseContent('a_type_from_the_future', { title: 'hi' })).toBeNull()
  })

  it('never throws on a blob that is not an object', () => {
    for (const type of TYPES) {
      expect(() => parseContent(type, null)).not.toThrow()
      expect(() => parseContent(type, 'a string')).not.toThrow()
      expect(() => parseContent(type, 42)).not.toThrow()
      expect(() => parseContent(type, [])).not.toThrow()
    }
  })

  it('drops a broken section rather than taking the page down', () => {
    const row = { id: 'stat_row-10', type: 'stat_row', sort_order: 10, visible: true, content: {} }
    expect(parseSection(row)).toBeNull()
  })

  it('keeps id, order and visibility on a section that survives', () => {
    const row = {
      id: 'hero-10',
      type: 'hero',
      sort_order: 10,
      visible: false,
      content: { title: 'Claude', accent: '-ON' },
    }
    const section = parseSection(row)
    expect(section).not.toBeNull()
    expect(section!.id).toBe('hero-10')
    expect(section!.sort_order).toBe(10)
    expect(section!.visible).toBe(false)
  })
})

describe('every starter passes its own validator', () => {
  // adding a section type cannot ship a placeholder that fails to render
  for (const type of TYPES) {
    it(`${type}`, () => {
      expect(parseContent(type, SECTION_FIELDS[type].starter)).not.toBeNull()
    })
  }
})

describe('every dropdown option offered survives validation', () => {
  function selects(fields: Field[]): { key: string; options: { value: string }[] }[] {
    const found: { key: string; options: { value: string }[] }[] = []
    for (const field of fields) {
      if (field.kind === 'select') found.push({ key: field.key, options: field.options })
      else if (field.kind === 'group' || field.kind === 'list') found.push(...selects(field.fields))
    }
    return found
  }

  for (const type of TYPES) {
    const found = selects(SECTION_FIELDS[type].fields)
    if (found.length === 0) continue

    it(`${type}`, () => {
      for (const { key, options } of found) {
        for (const option of options) {
          const starter = structuredClone(SECTION_FIELDS[type].starter) as Record<string, unknown>
          // top-level selects only; nested ones are covered by their own defaults
          if (!(key in starter)) continue
          starter[key] = option.value
          const parsed = parseContent(type, starter) as Record<string, unknown> | null
          expect(parsed, `${type}.${key} = ${option.value}`).not.toBeNull()
          expect(parsed![key], `${type}.${key} = ${option.value}`).toBe(option.value)
        }
      }
    })
  }
})

describe('the required-vs-defaulted policy', () => {
  it('drops a section whose whole reason for existing is empty', () => {
    expect(parseContent('stat_row', { stats: [] })).toBeNull()
    expect(parseContent('reference_list', { references: [] })).toBeNull()
    expect(parseContent('nav', { links: [] })).toBeNull()
    expect(parseContent('knowledge_gallery', { cards: [] })).toBeNull()
    expect(parseContent('products_table', { rows: [] })).toBeNull()
    expect(parseContent('steps', { steps: [] })).toBeNull()
  })

  it('renders a section with everything optional missing', () => {
    expect(parseContent('hero', {})).not.toBeNull()
    expect(parseContent('callout', {})).not.toBeNull()
    expect(parseContent('idea_board', {})).not.toBeNull()
    expect(parseContent('section_intro', {})).not.toBeNull()
  })

  it('drops a half-filled button rather than rendering one that goes nowhere', () => {
    const noHref = parseContent('callout', { cta: { label: 'Read more', href: '' } })
    expect(noHref).not.toBeNull()
    expect(noHref).not.toHaveProperty('cta')

    const noLabel = parseContent('callout', { cta: { label: '', href: '/somewhere' } })
    expect(noLabel).not.toHaveProperty('cta')

    const whole = parseContent('callout', { cta: { label: 'Read', href: '/x' } })
    expect(whole).toHaveProperty('cta', { label: 'Read', href: '/x' })
  })

  it('requires an image source but allows an empty alt (a decorative image)', () => {
    const decorative = parseContent('idea_board', {
      images: [{ src: '/a.png', alt: '' }, { src: '', alt: 'no source' }],
    }) as { images: unknown[] }
    expect(decorative.images).toEqual([{ src: '/a.png', alt: '' }])
  })

  it('drops blank entries from a list of plain words', () => {
    const board = parseContent('idea_board', { tags: ['a', '', '   ', 'b'] }) as { tags: string[] }
    expect(board.tags).toEqual(['a', 'b'])
  })
})

describe('tolerant defaults', () => {
  it('falls back to a known hover for a value saved before the field existed', () => {
    const grid = parseContent('card_grid', {
      cards: [{ title: 'x' }],
      hover: 'sparkle',
    }) as { hover: string }
    expect(grid.hover).toBe('tilt')
  })

  it('clamps a number into its allowed range', () => {
    const wide = parseContent('card_grid', { cards: [{ title: 'x' }], columns: 99 }) as {
      columns: number
    }
    expect(wide.columns).toBe(4)

    const narrow = parseContent('card_grid', { cards: [{ title: 'x' }], columns: -3 }) as {
      columns: number
    }
    expect(narrow.columns).toBe(1)
  })

  it('caps a list rather than rendering a thousand rows', () => {
    const many = Array.from({ length: 500 }, (_, i) => ({ figure: String(i), label: 'x' }))
    const stats = parseContent('stat_row', { stats: many }) as { stats: unknown[] }
    expect(stats.stats).toHaveLength(8)
  })

  it('reads an unknown status as “Not started” rather than dropping the card', () => {
    const gallery = parseContent('knowledge_gallery', {
      cards: [{ name: 'Claude Code', status: 'Halfway' }],
    }) as { cards: { status: string }[] }
    expect(gallery.cards[0].status).toBe('Not started')
  })

  it('does not recurse forever on deeply nested imported blocks', () => {
    let deep: unknown = { type: 'paragraph', text: 'bottom' }
    for (let i = 0; i < 50; i++) deep = { type: 'toggle', children: [deep] }
    expect(() => parseContent('rich_text', { blocks: [deep] })).not.toThrow()
  })
})

describe('placeholder content survives whole', () => {
  it('six identical, un-renamed items all survive — none is folded into another', () => {
    // every item an editor has added but not yet written looks the same; the
    // pipeline (and the components, which key by position) must keep them all
    const cards = Array.from({ length: 6 }, () => ({ title: 'First card', body: '' }))
    const grid = parseContent('card_grid', { cards }) as { cards: unknown[] }
    expect(grid.cards).toHaveLength(6)

    const links = Array.from({ length: 6 }, () => ({ label: 'Words', href: '/x' }))
    const footer = parseContent('footer', { links }) as { links: unknown[] }
    expect(footer.links).toHaveLength(6)
  })
})

describe('sectionRenders', () => {
  it('agrees with the validator the site runs', () => {
    const good = { id: 'a', type: 'hero', sort_order: 10, visible: true, content: { title: 'x' } }
    const bad = { id: 'b', type: 'stat_row', sort_order: 20, visible: true, content: { stats: [] } }
    expect(sectionRenders(good)).toBe(true)
    expect(sectionRenders(bad)).toBe(false)
  })
})

describe('PARSERS is total', () => {
  it('has one parser per section type', () => {
    expect(Object.keys(PARSERS).sort()).toEqual(TYPES.slice().sort())
  })
})
