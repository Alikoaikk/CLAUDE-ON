/**
 * Slug rules, shared by the browser and the store.
 *
 * The editor checks a slug's *shape* as you type so the error appears next to
 * the field; the store re-checks it, and re-checks uniqueness inside the write
 * queue — a check made in the client proves nothing about who calls the API.
 * (design.md §3)
 */

/**
 * Refused because a real route already answers there and the page could never
 * be reached: `admin`, `api`, `preview` are shadowed by the editor's own
 * routes; the rest by the public site's.
 */
export const RESERVED_SLUGS: readonly string[] = [
  'admin',
  'api',
  'preview',
  'new',
  'nav',
  'assets',
  'login',
  'profile',
  'claude-code',
  'claude-design',
]

export const slugify = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

/** Validate a slug's shape. Uniqueness is checked separately, inside the queue. */
export function checkSlug(slug: string): string | null {
  if (!slug) return 'Enter a web address.'
  if (slug !== slugify(slug)) return 'Use lowercase letters, numbers and hyphens only.'
  if (slug.length > 60) return 'That web address is too long.'
  if (slug === 'home') return '“home” is the front page — it already exists.'
  if (RESERVED_SLUGS.includes(slug)) return `“${slug}” is reserved by the site.`
  return null
}
