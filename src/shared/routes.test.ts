import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { pagePath, pageAnswersAt } from './routes'
import type { StoredPage } from './content'

const ROOT = process.cwd()

/**
 * One page, one address.
 *
 * A page that names a parent moves to `/<parent>/<slug>` and STOPS answering at
 * `/<slug>`. Both halves matter: without the move the curriculum could not keep
 * its URLs, and without the withdrawal every lesson would be reachable at two
 * addresses — which splits inbound links and gives search engines a duplicate
 * of every page on the site.
 */
describe('where a page answers', () => {
  it('puts a top-level page at its slug', () => {
    expect(pagePath({ slug: 'offers' })).toBe('/offers')
  })

  it('puts a page with a parent underneath it', () => {
    expect(pagePath({ slug: 'models', parent: 'claude-code' })).toBe('/claude-code/models')
  })

  it('keeps the front page at the root, not at /home', () => {
    expect(pagePath({ slug: 'home' })).toBe('/')
  })

  it('answers at its own address', () => {
    expect(pageAnswersAt({ slug: 'offers' }, undefined, 'offers')).toBe(true)
    expect(pageAnswersAt({ slug: 'models', parent: 'claude-code' }, 'claude-code', 'models')).toBe(true)
  })

  it('does NOT answer at the top level once it has a parent', () => {
    expect(pageAnswersAt({ slug: 'models', parent: 'claude-code' }, undefined, 'models')).toBe(false)
  })

  it('does NOT answer under a parent it does not have', () => {
    expect(pageAnswersAt({ slug: 'offers' }, 'claude-code', 'offers')).toBe(false)
    expect(pageAnswersAt({ slug: 'models', parent: 'claude-code' }, 'claude-design', 'models')).toBe(false)
  })
})

describe('the real content files', () => {
  const load = async (): Promise<StoredPage[]> => {
    const dir = path.join(ROOT, 'content/pages')
    const files = (await readdir(dir)).filter((f) => f.endsWith('.json'))
    return Promise.all(
      files.map(async (f) => JSON.parse(await readFile(path.join(dir, f), 'utf8')) as StoredPage),
    )
  }

  it('give every page a distinct address', async () => {
    const pages = await load()
    const seen = new Map<string, string>()
    for (const page of pages) {
      const address = pagePath(page)
      const clash = seen.get(address)
      expect(clash, `${page.slug} and ${clash} both answer at ${address}`).toBeUndefined()
      seen.set(address, page.slug)
    }
  })

  it('never name a parent that is not itself a page', async () => {
    const pages = await load()
    const slugs = new Set(pages.map((p) => p.slug))
    for (const page of pages) {
      if (!page.parent) continue
      expect(
        slugs.has(page.parent),
        `${page.slug} sits under "${page.parent}", which is not a page — its breadcrumb would lead nowhere`,
      ).toBe(true)
    }
  })
})
