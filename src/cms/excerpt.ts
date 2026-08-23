/**
 * A row quotes its own words.
 *
 * Fifteen rows labelled only "Card grid" are indistinguishable to someone who
 * thinks in headlines, so each row in the editor's CONTENTS list shows the
 * first real words inside it. (design.md §9)
 */

import type { StoredSection } from '@shared/content'

/** The fields a reader would look at first, in that order. */
const CANDIDATES = [
  'title',
  'heading',
  'name',
  'question',
  'intro',
  'lead',
  'body',
  'quote',
  'caption',
  'wordmark',
]

/**
 * Fields that label the *container* rather than name its contents. A guide
 * gallery's `dbLabel` ("what you need") tells you nothing about which gallery
 * this is; the first card's name does. Skipped unless nothing better exists.
 */
/** Machine values, never words: quoting a path or an address helps nobody. */
const MECHANICAL = new Set([
  'src',
  'href',
  'alt',
  'id',
  'type',
  'status',
  'icon',
  'hover',
  'lang',
  'filename',
  'mediaSide',
  'align',
  'price',
  'cadence',
  'date',
])

const WEAK = new Set([
  'dbLabel',
  'startWithLabel',
  'thenExploreLabel',
  'tagsLabel',
  'skillsLabel',
  'questionsLabel',
  'note',
  'scrollCue',
  'kicker',
  'chapter',
  'anchorId',
  'accent',
  'eyebrow',
  'role',
])

function firstString(value: unknown, depth = 0): string | null {
  if (depth > 3) return null

  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed === '' ? null : trimmed
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = firstString(item, depth + 1)
      if (found) return found
    }
    return null
  }

  if (typeof value === 'object' && value !== null) {
    const obj = value as Record<string, unknown>

    // named fields first, in the order a reader would look for them
    for (const key of CANDIDATES) {
      const found = firstString(obj[key], depth + 1)
      if (found) return found
    }
    // then anything else that actually identifies this block
    for (const key of Object.keys(obj)) {
      if (CANDIDATES.includes(key) || WEAK.has(key) || MECHANICAL.has(key)) continue
      const found = firstString(obj[key], depth + 1)
      if (found) return found
    }
    // and only then the container's own label, rather than showing nothing
    for (const key of Object.keys(obj)) {
      if (!WEAK.has(key)) continue
      const found = firstString(obj[key], depth + 1)
      if (found) return found
    }
  }

  return null
}

export function sectionExcerpt(section: Pick<StoredSection, 'content'>, max = 90): string {
  const text = firstString(section.content)
  if (!text) return ''
  const flat = text.replace(/\s+/g, ' ')
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat
}
