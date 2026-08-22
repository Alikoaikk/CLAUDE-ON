/**
 * The reviewer's comparison. Two JSON blobs side by side is not a comparison;
 * it is the raw material for one. Flatten both to leaf values and report only
 * the leaves that differ, with a readable path (`cards[1].title`).
 *
 * Deliberately shallow in ambition (spec §10.5):
 *   - no move detection — a list item that shifted reads as two changes,
 *     which is honest about what the file now says;
 *   - no per-word text diff — the whole old string and the whole new string,
 *     because half a sentence highlighted is harder to read than both;
 *   - arrays compare by index, matching the renderers' keying rule.
 *
 * Pure: no IO, no React, so it tests directly and runs in the browser.
 */

import type { DiffLeaf } from './types'

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function flatten(value: unknown, path: string, out: Map<string, unknown>): void {
  if (Array.isArray(value)) {
    if (value.length === 0) out.set(path || '(list)', '(empty list)')
    value.forEach((item, i) => flatten(item, `${path}[${i}]`, out))
    return
  }
  if (isObj(value)) {
    const keys = Object.keys(value)
    if (keys.length === 0) out.set(path || '(value)', '(empty)')
    for (const key of keys) {
      flatten(value[key], path ? `${path}.${key}` : key, out)
    }
    return
  }
  out.set(path || '(value)', value)
}

/** The leaves where `after` differs from `before`, in path order. */
export function diffLeaves(before: unknown, after: unknown): DiffLeaf[] {
  const a = new Map<string, unknown>()
  const b = new Map<string, unknown>()
  if (before !== null && before !== undefined) flatten(before, '', a)
  if (after !== null && after !== undefined) flatten(after, '', b)

  const paths = [...new Set([...a.keys(), ...b.keys()])].sort()
  const out: DiffLeaf[] = []
  for (const path of paths) {
    const beforeValue = a.has(path) ? a.get(path) : undefined
    const afterValue = b.has(path) ? b.get(path) : undefined
    if (Object.is(beforeValue, afterValue)) continue
    out.push({ path, before: beforeValue, after: afterValue })
  }
  return out
}
