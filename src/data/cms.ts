/**
 * The public site's read path.
 *
 * The store writes `content/**` on disk; the built site is static, so content
 * is baked into the bundle through `virtual:claude-on-content` (see
 * `scripts/cms-api.mjs`). The virtual module already carries **published pages
 * and visible sections only** — a draft must never ship in JavaScript anyone
 * can read — and everything is still validated here through the *same*
 * `parseSection` the editor runs. Reads work everywhere; only saving needs the
 * dev server.
 *
 * A malformed blob drops its own section, never the page.
 */

import content from 'virtual:claude-on-content'
import { parsePageProperties, parseSection, parseShared } from '@cms/content'
import type { Page, Section, SharedBlock } from '@shared/content'
import { pageAnswersAt } from '@shared/routes'

/** Every published page as stored, keyed by slug. */
const bySlug = new Map(content.pages.map((page) => [page.slug, page]))

/** The page ready to render: sorted, each blob validated, broken ones dropped. */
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
    // every default stays absent, so `page.layout === undefined` reads as `site`
    ...parsePageProperties(stored, stored.slug),
    sections,
  }
}

/** A page only the public site should see — unpublished pages are not served. */
export function getPublishedPage(slug: string): Page | null {
  const page = getPage(slug)
  return page?.published ? page : null
}

/**
 * The published page that answers a matched address, or null.
 *
 * `parent` is the first segment of a two-segment address and `undefined` at the
 * top level. Going through `pageAnswersAt` is what keeps a page with a parent
 * from ALSO answering at `/<slug>` — the router asks the same question the
 * tests do.
 */
export function getPageAt(parent: string | undefined, slug: string): Page | null {
  const page = getPublishedPage(slug)
  return page && pageAnswersAt(page, parent, slug) ? page : null
}

/** Every published page, for menus, breadcrumbs and destination pickers. */
export function allPublishedPages(): Page[] {
  return content.pages
    .map((p) => getPage(p.slug))
    .filter((p): p is Page => p !== null && p.published)
}

/** The site-wide menu, or `null` when hidden, missing or invalid. */
export function getNav(): SharedBlock | null {
  return parseShared(content.nav)
}

/** The site-wide footer, or `null` when hidden, missing or invalid. */
export function getFooter(): SharedBlock | null {
  return parseShared(content.footer)
}

/** Every published page's slug — for link checking and route generation. */
export const publishedSlugs: string[] = content.pages.map((p) => p.slug)
