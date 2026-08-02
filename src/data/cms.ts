/**
 * The public site's read path.
 *
 * The store writes `content/**` on disk; the built site is static, so the same
 * JSON is bundled at build time and validated here through the *same*
 * `parseSection` the editor runs. Reads work everywhere — only saving needs the
 * dev server.
 *
 * A malformed blob drops its own section, never the page.
 */

import { parseSection, parseShared } from '@cms/content'
import type { Page, Section, SharedBlock, StoredPage, StoredShared } from '@shared/content'

const pageModules = import.meta.glob<StoredPage>('../../content/pages/*.json', {
  eager: true,
  import: 'default',
})

const navModule = import.meta.glob<StoredShared>('../../content/shared/nav.json', {
  eager: true,
  import: 'default',
})

const storedPages: StoredPage[] = Object.values(pageModules)

/** Every page as stored, keyed by slug. */
const bySlug = new Map(storedPages.map((page) => [page.slug, page]))

/** The page ready to render: visible sections only, sorted, each blob validated. */
export function getPage(slug: string): Page | null {
  const stored = bySlug.get(slug)
  if (!stored) return null

  const sections = (stored.sections ?? [])
    .filter((s) => s.visible)
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(parseSection)
    .filter((s): s is Section => s !== null)

  return {
    slug: stored.slug,
    title: stored.title,
    description: stored.description ?? '',
    published: Boolean(stored.published),
    sections,
  }
}

/** A page only the public site should see — unpublished pages are not served. */
export function getPublishedPage(slug: string): Page | null {
  const page = getPage(slug)
  return page?.published ? page : null
}

/** The site-wide menu, or `null` when hidden, missing or invalid. */
export function getNav(): SharedBlock | null {
  const stored = Object.values(navModule)[0]
  if (!stored || !stored.visible) return null
  return parseShared(stored)
}

/** Every published page's slug — for link checking and route generation. */
export const publishedSlugs: string[] = storedPages
  .filter((p) => p.published)
  .map((p) => p.slug)
