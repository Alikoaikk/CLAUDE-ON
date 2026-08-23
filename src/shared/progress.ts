/**
 * Which pages the progress tracker follows, derived from the CMS.
 *
 * A page opts in by carrying a `progressId`. That id — never the slug — is what
 * reaches Supabase, and the separation is the whole point: the id is a row in
 * someone's `module_progress` table, so renaming a page or moving it under a
 * different parent must not erase their record of having finished it.
 *
 * Browser-safe, pure, and takes its pages as an argument, so it can be tested
 * without a filesystem or a bundle.
 */

import type { Page } from './content'
import { pagePath } from './routes'

export type ProgressState = 'Not started' | 'In progress' | 'Done'

export const progressStates: ProgressState[] = ['Not started', 'In progress', 'Done']

export interface ProgressModule {
  /** the stable key stored against the reader's account */
  id: string
  title: string
  description: string
  /** where to send someone who wants to read it */
  path: string
  /** the parent it sits under; top-level pages are products */
  group: string
}

/** Top-level tracked pages are the products; everything else groups by parent. */
export const PRODUCT_GROUP = 'product'

/**
 * Build the tracked modules from published pages.
 *
 * Two pages claiming one id would make progress ambiguous in both directions —
 * reading it and writing it — so the first in address order wins and the second
 * is dropped rather than silently shadowing it.
 */
export function progressModulesFrom(pages: readonly Page[]): ProgressModule[] {
  const tracked = pages
    .filter((p) => p.published && p.progressId)
    .sort((a, b) => {
      // products first, then course pages, each set in address order — the same
      // order the profile screen reads them out in
      const ga = a.parent ?? ''
      const gb = b.parent ?? ''
      return ga.localeCompare(gb) || pagePath(a).localeCompare(pagePath(b))
    })

  const seen = new Set<string>()
  const modules: ProgressModule[] = []
  for (const page of tracked) {
    const id = page.progressId!
    if (seen.has(id)) continue
    seen.add(id)
    modules.push({
      id,
      title: page.title,
      description: page.description,
      path: pagePath(page),
      group: page.parent ?? PRODUCT_GROUP,
    })
  }
  return modules
}

export const progressStateToPercent = (state?: ProgressState) =>
  state === 'Done' ? 100 : state === 'In progress' ? 50 : 0

export const progressStateLabel = (state?: ProgressState) => state ?? 'Not started'
