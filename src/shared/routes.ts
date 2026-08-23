/**
 * Where a page answers.
 *
 * Part of the contract, not of either tree: the router uses it to serve pages,
 * the editor uses it to show an editor what a page's address will be, and the
 * destination picker uses it to offer real targets. One rule, one place.
 *
 * Browser-safe — no node imports — because the editor's screens import it.
 */

import type { StoredPage, Page } from './content'

/** The only two fields addressing needs. Both page shapes satisfy it. */
export type Addressable = Pick<StoredPage, 'slug'> & Partial<Pick<StoredPage, 'parent'>>

/** The front page is the root, not `/home`. */
export const HOME_SLUG = 'home'

/**
 * The single address this page answers at.
 *
 * A page with a parent moves underneath it and, per `pageAnswersAt`, stops
 * answering at the top level — one page, one address. Two addresses would split
 * inbound links between them and hand a search engine a duplicate of the page.
 */
export function pagePath(page: Addressable): string {
  if (page.slug === HOME_SLUG) return '/'
  return page.parent ? `/${page.parent}/${page.slug}` : `/${page.slug}`
}

/**
 * Does this page answer the address the router matched?
 *
 * `parent` is the first URL segment when there are two, and `undefined` for a
 * top-level address. Stated as a predicate rather than a lookup so the router
 * and the tests agree by construction.
 */
export function pageAnswersAt(
  page: Addressable,
  parent: string | undefined,
  slug: string,
): boolean {
  return page.slug === slug && (page.parent ?? undefined) === (parent || undefined)
}

/** The pages that belong to a parent, in stored order. */
export function childrenOf<T extends Addressable>(pages: readonly T[], parent: string): T[] {
  return pages.filter((p) => p.parent === parent)
}

/** A page's words in a menu or a breadcrumb: its nav label when it has one. */
export function pageLabel(page: Pick<Page, 'title'> & Partial<Pick<Page, 'navLabel'>>): string {
  return page.navLabel?.trim() || page.title
}
