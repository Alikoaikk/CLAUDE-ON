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
 * be reached — or never be *opened*: `admin`, `api`, `preview` shadow the
 * public page; `new`, `nav`, `footer` and `blocks` shadow the editor's own
 * screens (`/admin/blocks` answers before `/admin/<slug>`, so a page named
 * "blocks" would save fine and never open); the rest are the site's own
 * routes and asset directories.
 *
 * `claude-code` and `claude-design` used to sit here, back when React
 * components answered at those addresses. They are ordinary CMS pages now, so
 * reserving them would forbid the editor from re-creating the very pages it
 * owns. Uniqueness is what stops a second one, and that is checked separately.
 */
export const RESERVED_SLUGS: readonly string[] = [
  'admin',
  'api',
  'preview',
  'new',
  'nav',
  'footer',
  'blocks',
  'review',
  'people',
  'activity',
  'profile',
  'assets',
  'uploads',
  'login',
  'profile',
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
  if (slug !== slugify(slug))
    return 'A web address can only use lowercase letters, numbers and hyphens — like “offers” or “setup-notes”.'
  if (slug.length > 60) return 'That web address is too long.'
  if (slug === 'home') return '“home” is the front page — it already exists.'
  if (RESERVED_SLUGS.includes(slug)) return `“${slug}” is used by the site itself. Pick another word.`
  return null
}
