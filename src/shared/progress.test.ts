import { describe, expect, it } from 'vitest'
import { progressModulesFrom } from './progress'
import type { Page } from './content'

const page = (p: Partial<Page> & { slug: string }): Page => ({
  title: p.slug,
  description: '',
  published: true,
  sections: [],
  ...p,
})

/**
 * Progress module ids are USER DATA: each one is a row in someone's Supabase
 * `module_progress` table. Deriving them from CMS pages must therefore never
 * let a page's address decide the id — renaming a page would silently erase
 * everyone's record of finishing it.
 */
describe('progress modules derived from pages', () => {
  it('tracks only the pages that ask to be tracked', () => {
    const modules = progressModulesFrom([
      page({ slug: 'about' }),
      page({ slug: 'models', progressId: 'models' }),
    ])
    expect(modules.map((m) => m.id)).toEqual(['models'])
  })

  it('takes the id from progressId, never from the slug', () => {
    const modules = progressModulesFrom([
      page({ slug: 'installation', progressId: 'installation-init' }),
    ])
    // the page was renamed; the id — and so the stored progress — did not move
    expect(modules[0].id).toBe('installation-init')
    expect(modules[0].path).toBe('/installation')
  })

  it('ignores an unpublished page', () => {
    const modules = progressModulesFrom([
      page({ slug: 'draft', progressId: 'draft', published: false }),
    ])
    expect(modules).toEqual([])
  })

  it('groups a page by its parent, and top-level pages as products', () => {
    const modules = progressModulesFrom([
      page({ slug: 'claude-ai', progressId: 'claude-ai' }),
      page({ slug: 'models', progressId: 'models', parent: 'claude-code' }),
    ])
    expect(modules.map((m) => m.group)).toEqual(['product', 'claude-code'])
  })

  it('points each module at the page’s real address', () => {
    const modules = progressModulesFrom([
      page({ slug: 'models', progressId: 'models', parent: 'claude-code' }),
    ])
    expect(modules[0].path).toBe('/claude-code/models')
  })

  it('refuses to mint two modules with the same id', () => {
    // two pages claiming one id would make progress ambiguous in both directions
    const modules = progressModulesFrom([
      page({ slug: 'a', progressId: 'dup' }),
      page({ slug: 'b', progressId: 'dup' }),
    ])
    expect(modules).toHaveLength(1)
    expect(modules[0].path).toBe('/a')
  })

  it('orders products before course pages, then by address', () => {
    const modules = progressModulesFrom([
      page({ slug: 'models', progressId: 'models', parent: 'claude-code' }),
      page({ slug: 'claude-ai', progressId: 'claude-ai' }),
      page({ slug: 'agents', progressId: 'agents', parent: 'claude-code' }),
    ])
    expect(modules.map((m) => m.id)).toEqual(['claude-ai', 'agents', 'models'])
  })
})
