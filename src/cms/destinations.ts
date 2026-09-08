/**
 * Real destinations for link fields, so an editor never has to remember that
 * the products band answers to `#products`.
 *
 * Built **from the content itself** — the pages that exist and the sections
 * actually on them — so a page created a minute ago is offered, and a deleted
 * section stops being. Nothing here is a hardcoded URL list. (design.md §11)
 */

import { listPages, getStoredPage } from './store'
import { SECTION_FIELDS, isSectionType } from './fields'
import { pagePath } from '@shared/routes'
import type { Destination } from './types'

export async function listDestinations(): Promise<Destination[]> {
  const out: Destination[] = []
  const pages = await listPages()

  for (const summary of pages) {
    const href = pagePath(summary)
    out.push({
      href,
      label: summary.title,
      group: 'Pages',
      offline: !summary.published,
    })

    const page = await getStoredPage(summary.slug)
    if (!page) continue

    for (const section of page.sections) {
      if (!isSectionType(section.type)) continue

      // The anchor mirrors the component's own `id`; a test fails if it drifts.
      const meta = SECTION_FIELDS[section.type]
      const content = section.content as Record<string, unknown> | null
      const own = typeof content?.anchorId === 'string' ? content.anchorId.trim() : ''
      const anchor = own || meta.anchor
      if (!anchor) continue

      out.push({
        // Page-absolute: a bare hash scrolls nowhere from another page, and the
        // menu is site-wide.
        href: `${href === '/' ? '/' : href}#${anchor}`,
        label: `${meta.label} — ${summary.title}`,
        group: 'Sections',
        offline: !summary.published || !section.visible,
      })
    }
  }

  return out
}
