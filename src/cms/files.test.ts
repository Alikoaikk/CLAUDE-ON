import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { appendLine, canonicalJson, readJson, readLines, sameJson, writeJson } from './files'

let root: string

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'claude-on-files-'))
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('canonical JSON', () => {
  it('the same row rebuilt by a different spread compares equal', () => {
    // JSON.stringify orders keys by insertion; without canonicalisation every
    // approval would look like a conflict
    const a = { id: 'hero-10', visible: true, content: { title: 'x', body: 'y' } }
    const b = { content: { body: 'y', title: 'x' }, visible: true, id: 'hero-10' }
    expect(canonicalJson(a)).toBe(canonicalJson(b))
    expect(sameJson(a, b)).toBe(true)
  })

  it('sorts keys all the way down, and arrays stay ordered', () => {
    expect(sameJson({ list: [1, 2] }, { list: [2, 1] })).toBe(false)
    expect(sameJson({ a: { z: 1, b: 2 } }, { a: { b: 2, z: 1 } })).toBe(true)
  })

  it('treats an absent key and an undefined key alike', () => {
    expect(sameJson({ a: 1, b: undefined }, { a: 1 })).toBe(true)
  })
})

describe('json io', () => {
  it('answers null for a missing file AND for invalid JSON alike', async () => {
    expect(await readJson(path.join(root, 'nope.json'))).toBeNull()
    await writeFile(path.join(root, 'bad.json'), '{not json', 'utf8')
    expect(await readJson(path.join(root, 'bad.json'))).toBeNull()
  })

  it('writes pretty-printed, newline-terminated, and leaves no temp files', async () => {
    await writeJson(path.join(root, 'a.json'), { one: 1 })
    const raw = await readFile(path.join(root, 'a.json'), 'utf8')
    expect(raw.endsWith('\n')).toBe(true)
    expect(raw).toContain('\n  "one": 1')
    expect((await readdir(root)).filter((f) => f.includes('.tmp'))).toEqual([])
  })
})

describe('the append log', () => {
  it('appends whole lines and reads them back, skipping blanks', async () => {
    const file = path.join(root, 'log', 'day.txt')
    await appendLine(file, JSON.stringify({ n: 1 }))
    await appendLine(file, JSON.stringify({ n: 2 }))
    const lines = await readLines(file)
    expect(lines).toHaveLength(2)
    expect(JSON.parse(lines[1])).toEqual({ n: 2 })
  })
})
