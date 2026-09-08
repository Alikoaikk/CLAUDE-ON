/**
 * The queue's shared vocabulary: how a pending change reads on a row, and the
 * reviewer's diff table. Meaning is carried by wording as well as colour,
 * never colour alone.
 */

import type { ReactNode } from 'react'
import { diffLeaves } from '../diff'
import type { PendingChange, SessionUser } from '../types'
import { Chip } from './chrome'

/** The one chip that tells an editor where a thing stands. */
export function ChangeChip({
  change,
  me,
}: {
  change: PendingChange | null | undefined
  me: SessionUser | null
}): ReactNode {
  if (!change) return null
  const mine = change.authorId === me?.id
  if (!mine) return <Chip tone="info">Locked by {change.authorName}</Chip>
  if (change.status === 'submitted') return <Chip tone="info">In review</Chip>
  if (change.status === 'rejected') return <Chip tone="warn">Sent back</Chip>
  return <Chip tone="hidden">Draft</Chip>
}

const show = (value: unknown): string => {
  if (value === undefined) return '—'
  if (value === null) return '(nothing)'
  if (typeof value === 'string') return value === '' ? '(empty)' : value
  return String(value)
}

/**
 * What actually changed, leaf by leaf, with a readable path. No move
 * detection, no per-word highlighting — the whole old value and the whole
 * new value, which is honest about what the file now says.
 */
export function DiffTable({ before, after }: { before: unknown; after: unknown }) {
  const leaves = diffLeaves(before, after)
  if (leaves.length === 0) {
    return <p className="text-[12px] text-[var(--cms-faint)]">No difference — nothing would change.</p>
  }
  return (
    <div className="cms-scroll overflow-x-auto overscroll-x-contain rounded-[var(--cms-radius)] border border-[var(--cms-line)]">
      <table className="w-full text-left text-[12px]">
        <thead>
          <tr className="border-b border-[var(--cms-line)] bg-[var(--cms-sunken)] text-[10px] font-semibold tracking-[0.06em] text-[var(--cms-faint)] uppercase">
            <th className="px-2.5 py-1.5 font-semibold">Field</th>
            <th className="px-2.5 py-1.5 font-semibold">Now live</th>
            <th className="px-2.5 py-1.5 font-semibold">Would become</th>
          </tr>
        </thead>
        <tbody>
          {leaves.map((leaf) => (
            <tr key={leaf.path} className="border-b border-[var(--cms-line)] align-top last:border-0">
              <td className="px-2.5 py-1.5 font-[family-name:var(--cms-mono)] text-[11px] whitespace-nowrap text-[var(--cms-faint)]">
                {leaf.path}
              </td>
              <td className="max-w-[16rem] px-2.5 py-1.5 break-words text-[var(--cms-muted)] line-through decoration-[var(--cms-danger)]/40">
                {show(leaf.before)}
              </td>
              <td className="max-w-[16rem] px-2.5 py-1.5 break-words text-[var(--cms-ink)]">
                {show(leaf.after)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
