import { describe, expect, it } from 'vitest'
import { parsePageProperties } from './content'

/**
 * Page properties follow the same rule the row properties do: a default is
 * stored as ABSENCE. These tests pin that, because the moment a default starts
 * being written out, every page file changes on its next save and the queue's
 * "is this stale?" comparison starts reporting differences nobody made.
 */
describe('page properties', () => {
  it('writes nothing at all for a page that sets none of them', () => {
    expect(parsePageProperties({})).toEqual({})
  })

  it('keeps only the switches that differ from their default', () => {
    // reveal defaults ON, so only `false` is meaningful
    expect(parsePageProperties({ reveal: true })).toEqual({})
    expect(parsePageProperties({ reveal: false })).toEqual({ reveal: false })
    // showToc and inNav default OFF, so only `true` is
    expect(parsePageProperties({ showToc: false })).toEqual({})
    expect(parsePageProperties({ showToc: true })).toEqual({ showToc: true })
    expect(parsePageProperties({ inNav: false })).toEqual({})
    expect(parsePageProperties({ inNav: true })).toEqual({ inNav: true })
  })

  it('treats the default layout as absence', () => {
    expect(parsePageProperties({ layout: 'site' })).toEqual({})
    expect(parsePageProperties({ layout: 'lesson' })).toEqual({ layout: 'lesson' })
  })

  it('falls back to the default layout for a value it does not know', () => {
    // a page saved by a future build must still render, not disappear
    expect(parsePageProperties({ layout: 'carousel' })).toEqual({})
  })

  it('drops blank strings rather than storing an empty one', () => {
    expect(parsePageProperties({ parent: '   ', icon: '', metaTitle: '' })).toEqual({})
  })

  it('keeps the strings it is given, trimmed where a stray space would break a lookup', () => {
    expect(parsePageProperties({ parent: ' claude-code ' })).toEqual({ parent: 'claude-code' })
    expect(parsePageProperties({ progressId: ' models ' })).toEqual({ progressId: 'models' })
    // a label is words, so its spacing is the editor's business
    expect(parsePageProperties({ navLabel: 'Claude Code' })).toEqual({ navLabel: 'Claude Code' })
  })

  it('refuses a parent that is not a usable slug', () => {
    // a crafted parent must never reach a filesystem read or a route
    expect(parsePageProperties({ parent: '../../etc/passwd' })).toEqual({})
    expect(parsePageProperties({ parent: 'Not A Slug' })).toEqual({})
  })

  it('refuses a page that claims itself as its own parent', () => {
    // it would answer at /x/x and its breadcrumb would point at itself
    expect(parsePageProperties({ parent: 'x' }, 'x')).toEqual({})
    expect(parsePageProperties({ parent: 'y' }, 'x')).toEqual({ parent: 'y' })
  })

  it('clamps navOrder and ignores one that is not a number', () => {
    expect(parsePageProperties({ navOrder: 3 })).toEqual({ navOrder: 3 })
    expect(parsePageProperties({ navOrder: -5 })).toEqual({ navOrder: 0 })
    expect(parsePageProperties({ navOrder: 9999 })).toEqual({ navOrder: 999 })
    expect(parsePageProperties({ navOrder: 'first' })).toEqual({})
  })

  it('never throws on a blob that is not an object', () => {
    for (const junk of [null, undefined, 'x', 42, []]) {
      expect(() => parsePageProperties(junk)).not.toThrow()
      expect(parsePageProperties(junk)).toEqual({})
    }
  })
})
