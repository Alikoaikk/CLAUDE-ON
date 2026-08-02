import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * The store reads its root from the environment at import time, so each test
 * run gets a fresh temp directory and a fresh module instance.
 */
let root: string
let store: typeof import('./store')

async function seedPage(slug: string, sections: unknown[] = [], published = true) {
  await writeFile(
    path.join(root, 'pages', `${slug}.json`),
    JSON.stringify({ slug, title: slug, description: '', published, sections }, null, 2),
  )
}

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'claude-on-cms-'))
  await mkdir(path.join(root, 'pages'), { recursive: true })
  await mkdir(path.join(root, 'shared'), { recursive: true })
  process.env.CMS_CONTENT_ROOT = root
  // a fresh instance so ROOT (read once, at import) picks up this directory,
  // and so the write queue starts empty for each test
  vi.resetModules()
  store = await import('./store')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('slug safety', () => {
  it('refuses a slug that a real route already answers', () => {
    for (const reserved of ['admin', 'api', 'preview', 'login', 'nav']) {
      expect(store.checkSlug(reserved), reserved).not.toBeNull()
    }
  })

  it('refuses “home”, which is the front page by definition', () => {
    expect(store.checkSlug('home')).not.toBeNull()
  })

  it('refuses anything that is not already slug-shaped', () => {
    expect(store.checkSlug('Not A Slug')).not.toBeNull()
    expect(store.checkSlug('../etc/passwd')).not.toBeNull()
    expect(store.checkSlug('')).not.toBeNull()
  })

  it('accepts an ordinary slug', () => {
    expect(store.checkSlug('claude-cowork')).toBeNull()
  })

  it('keeps a traversal attempt inside the content directory', async () => {
    await seedPage('home')
    // basename() collapses the path, so this can only ever reach `passwd.json`
    const page = await store.getStoredPage('../../etc/passwd')
    expect(page).toBeNull()
  })
})

describe('page lifecycle', () => {
  it('creates a page unpublished — publishing is a separate, deliberate click', async () => {
    await store.createPage('guides', 'Guides')
    const page = await store.getStoredPage('guides')
    expect(page?.published).toBe(false)
    expect(page?.sections).toEqual([])
  })

  it('refuses a second page with the same address', async () => {
    await store.createPage('guides', 'Guides')
    await expect(store.createPage('guides', 'Guides again')).rejects.toThrow(/already/i)
  })

  it('refuses to delete the front page', async () => {
    await seedPage('home')
    await expect(store.deletePage('home')).rejects.toThrow()
    expect(await store.getStoredPage('home')).not.toBeNull()
  })

  it('renames a page without moving its address', async () => {
    await store.createPage('guides', 'Guides')
    await store.updatePageMeta('guides', 'Field guides', 'How to use Claude.')
    const page = await store.getStoredPage('guides')
    expect(page?.title).toBe('Field guides')
    expect(page?.slug).toBe('guides')
  })

  it('lists pages biggest-first, ties broken by title so order never reshuffles', async () => {
    await seedPage('a-page', [{ id: 'x', type: 'hero', sort_order: 10, visible: true, content: {} }])
    await seedPage('b-page', [{ id: 'x', type: 'hero', sort_order: 10, visible: true, content: {} }])
    await seedPage('big', [
      { id: 'x', type: 'hero', sort_order: 10, visible: true, content: {} },
      { id: 'y', type: 'hero', sort_order: 20, visible: true, content: {} },
    ])

    const pages = await store.listPages()
    expect(pages.map((p) => p.slug)).toEqual(['big', 'a-page', 'b-page'])
  })
})

describe('two views of a page', () => {
  beforeEach(async () => {
    await seedPage('home', [
      { id: 'hero-10', type: 'hero', sort_order: 10, visible: true, content: { title: 'Claude' } },
      { id: 'hidden-20', type: 'hero', sort_order: 20, visible: false, content: { title: 'Hidden' } },
      { id: 'broken-30', type: 'stat_row', sort_order: 30, visible: true, content: { stats: [] } },
    ])
  })

  it('getStoredPage returns the raw truth, hidden and broken rows included', async () => {
    const page = await store.getStoredPage('home')
    expect(page?.sections).toHaveLength(3)
  })

  it('getPage returns only what renders — hidden dropped, broken dropped individually', async () => {
    const page = await store.getPage('home')
    expect(page?.sections.map((s) => s.id)).toEqual(['hero-10'])
  })

  it('sorts by sort_order regardless of the order in the file', async () => {
    await seedPage('ordered', [
      { id: 'c', type: 'hero', sort_order: 30, visible: true, content: {} },
      { id: 'a', type: 'hero', sort_order: 10, visible: true, content: {} },
      { id: 'b', type: 'hero', sort_order: 20, visible: true, content: {} },
    ])
    const page = await store.getPage('ordered')
    expect(page?.sections.map((s) => s.id)).toEqual(['a', 'b', 'c'])
  })
})

describe('sections', () => {
  beforeEach(async () => {
    await seedPage('home', [
      { id: 'hero-10', type: 'hero', sort_order: 10, visible: true, content: { title: 'Claude' } },
    ])
  })

  it('adds at the bottom, hidden, with starter content', async () => {
    const id = await store.addSection('home', 'stat_row')
    const page = await store.getStoredPage('home')
    const added = page!.sections.find((s) => s.id === id)!
    expect(added.visible).toBe(false)
    expect(added.sort_order).toBe(20)
    // a new section renders immediately — it is never born "Not appearing"
    expect(added.content).not.toEqual({})
  })

  it('numbers new ids from the highest, leaving gaps of 10 for inserts', async () => {
    const first = await store.addSection('home', 'callout')
    const second = await store.addSection('home', 'callout')
    expect(first).toBe('callout-20')
    expect(second).toBe('callout-30')
  })

  it('refuses a type the site does not know', async () => {
    await expect(store.addSection('home', 'not_a_type')).rejects.toThrow()
  })

  it('moves by swapping neighbours, preserving the gaps', async () => {
    await store.addSection('home', 'callout') // sort_order 20
    await store.moveSection('home', 'callout-20', 'up')

    const page = await store.getStoredPage('home')
    const orders = page!.sections.map((s) => ({ id: s.id, sort_order: s.sort_order }))
    expect(orders).toEqual([
      { id: 'callout-20', sort_order: 10 },
      { id: 'hero-10', sort_order: 20 },
    ])
  })

  it('does nothing when moving past the end', async () => {
    await store.moveSection('home', 'hero-10', 'up')
    const page = await store.getStoredPage('home')
    expect(page!.sections[0].id).toBe('hero-10')
  })

  it('hiding keeps the content and the position', async () => {
    await store.setSectionVisible('home', 'hero-10', false)
    const page = await store.getStoredPage('home')
    expect(page!.sections[0].visible).toBe(false)
    expect(page!.sections[0].content).toEqual({ title: 'Claude' })
  })

  it('reports a section that is not on the page instead of writing anyway', async () => {
    await expect(store.setSectionVisible('home', 'nope', false)).rejects.toThrow(/no section/i)
  })
})

describe('write discipline', () => {
  it('serializes overlapping saves so neither is silently reverted', async () => {
    await seedPage('home', [
      { id: 'a', type: 'hero', sort_order: 10, visible: true, content: { title: 'A' } },
      { id: 'b', type: 'hero', sort_order: 20, visible: true, content: { title: 'B' } },
    ])

    // hide one section while saving another — without the queue, the second
    // write would win wholesale and one change would vanish
    await Promise.all([
      store.setSectionVisible('home', 'a', false),
      store.updateSectionContent('home', 'b', { title: 'B edited' }),
    ])

    const page = await store.getStoredPage('home')
    expect(page!.sections.find((s) => s.id === 'a')!.visible).toBe(false)
    expect(page!.sections.find((s) => s.id === 'b')!.content).toEqual({ title: 'B edited' })
  })

  it('one failed write does not wedge the queue', async () => {
    await seedPage('home', [
      { id: 'a', type: 'hero', sort_order: 10, visible: true, content: {} },
    ])

    await expect(store.setSectionVisible('home', 'missing', true)).rejects.toThrow()
    // the queue still runs the next job
    await store.setSectionVisible('home', 'a', false)
    const page = await store.getStoredPage('home')
    expect(page!.sections[0].visible).toBe(false)
  })

  it('writes pretty-printed and newline-terminated, so a diff shows one line', async () => {
    await store.createPage('guides', 'Guides')
    const raw = await readFile(path.join(root, 'pages', 'guides.json'), 'utf8')
    expect(raw.endsWith('\n')).toBe(true)
    expect(raw).toContain('\n  "slug": "guides"')
  })

  it('leaves no temp files behind', async () => {
    await store.createPage('guides', 'Guides')
    const { readdir } = await import('node:fs/promises')
    const files = await readdir(path.join(root, 'pages'))
    expect(files.filter((f) => f.includes('.tmp'))).toEqual([])
  })
})

describe('the shared nav', () => {
  beforeEach(async () => {
    await writeFile(
      path.join(root, 'shared', 'nav.json'),
      JSON.stringify({
        id: 'nav',
        type: 'nav',
        visible: true,
        content: { wordmark: 'Claude', links: [{ label: 'Overview', href: '/#overview' }] },
      }),
    )
  })

  it('reads the raw row for editing and the rendered one for the site', async () => {
    expect(await store.getStoredNav()).not.toBeNull()
    expect(await store.getNav()).not.toBeNull()
  })

  it('returns null when hidden, so the site simply has no menu', async () => {
    await store.setNavVisible(false)
    expect(await store.getNav()).toBeNull()
    // still editable — hiding is not deleting
    expect(await store.getStoredNav()).not.toBeNull()
  })

  it('returns null when the stored blob no longer validates', async () => {
    await store.updateNav({ wordmark: 'Claude', links: [] })
    expect(await store.getNav()).toBeNull()
  })
})
