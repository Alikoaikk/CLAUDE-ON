/**
 * Shapes that cross the wire between the editor and the store.
 *
 * They live apart from `store.ts` / `media.ts` / `destinations.ts` because
 * those modules import `node:fs` — the browser must be able to name these
 * types without pulling the filesystem in behind them.
 */

export interface PageSummary {
  slug: string
  title: string
  description: string
  published: boolean
  sectionCount: number
}

export interface LibraryImage {
  /** the path the browser asks for, e.g. `/uploads/hero.png` */
  src: string
  name: string
  bytes: number
}

export interface Destination {
  href: string
  label: string
  group: string
  /** unpublished pages and hidden sections are offered, but flagged */
  offline: boolean
}
