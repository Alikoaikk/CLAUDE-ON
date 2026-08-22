/**
 * Heading helpers shared by `NotionBlocks` and the section table-of-contents.
 * A module of their own so component files export only components (which is
 * what keeps fast refresh working).
 */

import type { NBlock } from '../data/content'

/** Strip Notion sync artifacts ("- ", stray "**", leading "#") from headings. */
export function cleanHeading(text: string): string {
  return (text ?? '')
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^\s*#+\s*/, '')
    .replace(/^\s*[-*]\s+/, '')
    .trim()
}

export function headingSlug(text: string): string {
  return (
    cleanHeading(text)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  )
}

export interface TocItem {
  id: string
  label: string
  level: 1 | 2
}

/** Deterministic, de-duplicated heading list — drives both anchors and the TOC. */
export function headingList(blocks: NBlock[]): TocItem[] {
  const seen = new Map<string, number>()
  const out: TocItem[] = []
  for (const b of blocks) {
    if (b.type !== 'heading_1' && b.type !== 'heading_2') continue
    const label = cleanHeading(b.text ?? '')
    if (!label) continue
    const base = headingSlug(b.text ?? '')
    const n = seen.get(base) ?? 0
    seen.set(base, n + 1)
    out.push({ id: n ? `${base}-${n}` : base, label, level: b.type === 'heading_1' ? 1 : 2 })
  }
  return out
}
