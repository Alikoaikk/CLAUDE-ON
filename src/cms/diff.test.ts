import { describe, expect, it } from 'vitest'
import { diffLeaves } from './diff'

describe('the reviewer’s comparison', () => {
  it('reports only the leaves that differ, with readable paths', () => {
    const before = { title: 'Old words', cards: [{ title: 'A' }, { title: 'B' }] }
    const after = { title: 'New words', cards: [{ title: 'A' }, { title: 'C' }] }
    const leaves = diffLeaves(before, after)
    expect(leaves).toEqual([
      { path: 'cards[1].title', before: 'B', after: 'C' },
      { path: 'title', before: 'Old words', after: 'New words' },
    ])
  })

  it('arrays compare by index — a shifted item reads as changes, which is honest', () => {
    const leaves = diffLeaves({ list: ['a', 'b'] }, { list: ['b', 'a'] })
    expect(leaves.map((l) => l.path)).toEqual(['list[0]', 'list[1]'])
  })

  it('an added and a removed leaf both appear', () => {
    const leaves = diffLeaves({ old: 'x' }, { fresh: 'y' })
    expect(leaves).toEqual([
      { path: 'fresh', before: undefined, after: 'y' },
      { path: 'old', before: 'x', after: undefined },
    ])
  })

  it('a whole-value change (deletion) still reads', () => {
    const leaves = diffLeaves({ title: 'was here' }, null)
    expect(leaves).toEqual([{ path: 'title', before: 'was here', after: undefined }])
  })

  it('identical blobs produce no leaves', () => {
    expect(diffLeaves({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toEqual([])
  })
})
