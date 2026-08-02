import { describe, expect, it } from 'vitest'
import { sectionExcerpt } from './excerpt'
import { SECTION_FIELDS } from './fields'
import type { SectionType } from '@shared/content'

const excerpt = (content: unknown) => sectionExcerpt({ content })

describe('a row quotes its own words', () => {
  it('prefers the headline a reader would recognise', () => {
    expect(excerpt({ kicker: 'the lineup', title: 'Claude, everywhere you work' })).toBe(
      'Claude, everywhere you work',
    )
  })

  it('reaches into a list when the block has no headline of its own', () => {
    expect(excerpt({ stats: [{ figure: '14', label: 'section types' }] })).toBe('14')
  })

  it('skips a label that names the container rather than its contents', () => {
    // "what you need" is the collection's name — it doesn't say which gallery
    // this is. The first card does.
    expect(
      excerpt({
        dbLabel: 'what you need',
        startWithLabel: 'Start with',
        cards: [{ name: 'Claude Code' }],
      }),
    ).toBe('Claude Code')
  })

  it('falls back to the container label rather than showing nothing', () => {
    expect(excerpt({ dbLabel: 'what you need', cards: [] })).toBe('what you need')
  })

  it('collapses whitespace and truncates long words', () => {
    const long = 'a'.repeat(200)
    const out = excerpt({ title: long })
    expect(out.length).toBeLessThanOrEqual(90)
    expect(out.endsWith('…')).toBe(true)

    expect(excerpt({ title: 'one\n  two\tthree' })).toBe('one two three')
  })

  it('returns empty for a block with nothing in it yet', () => {
    expect(excerpt({})).toBe('')
    expect(excerpt(null)).toBe('')
    expect(excerpt({ title: '   ' })).toBe('')
  })

  it('never throws on a blob of any shape', () => {
    for (const value of [null, 42, 'text', [], [[[['deep']]]], { a: { b: { c: { d: 'x' } } } }]) {
      expect(() => excerpt(value)).not.toThrow()
    }
  })
})

describe('every starter produces words for its row', () => {
  // a freshly added block must be identifiable in the CONTENTS list
  for (const type of Object.keys(SECTION_FIELDS) as SectionType[]) {
    it(`${type}`, () => {
      expect(excerpt(SECTION_FIELDS[type].starter)).not.toBe('')
    })
  }
})
