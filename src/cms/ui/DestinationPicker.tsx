/**
 * A link's target is two different jobs — "point at one of my own pages" (a
 * choice from a known list) and "point at an address elsewhere" (free text) —
 * and the control is two things that say so plainly: a text box beside a
 * dropdown of the destinations that actually exist. A single fuzzy box would
 * have to guess which is happening. (design.md §11)
 *
 * The dropdown is an **action, not a state**: it fills the box and snaps back
 * to its placeholder, because what the link points at is the box's value.
 * Under the box, one line says what the current value resolves to — so a typo
 * is visible before saving, not after clicking the link on the live site.
 */

import { useEffect, useState } from 'react'
import { listDestinations } from '../api'
import type { Destination } from '../types'
import { Input, Select } from './chrome'

/** Shared across every picker on the screen; refreshed once per mount wave. */
let cache: Destination[] | null = null
let inflight: Promise<Destination[]> | null = null

/** Twelve link rows mount twelve pickers — they share one request. */
function fetchDestinations(): Promise<Destination[]> {
  inflight ??= listDestinations().then(
    (list) => {
      cache = list
      inflight = null
      return list
    },
    (err) => {
      inflight = null
      throw err
    },
  )
  return inflight
}

function resolutionLine(value: string, destinations: Destination[]) {
  const trimmed = value.trim()
  if (!trimmed) {
    return { tone: 'faint' as const, text: 'Empty — this link will not appear.' }
  }

  const match = destinations.find((d) => d.href === trimmed)
  if (match) {
    return match.offline
      ? {
          tone: 'warn' as const,
          text: `Goes to ${match.label} — not on the site right now, so this link won’t go anywhere until it is.`,
        }
      : { tone: 'ok' as const, text: `Goes to ${match.label} (${match.href}).` }
  }

  if (/^(https?:)?\/\//i.test(trimmed) || /^(mailto|tel):/i.test(trimmed)) {
    return { tone: 'faint' as const, text: 'An address on another site.' }
  }

  return {
    tone: 'warn' as const,
    text: 'Not a page or section on this site — check the spelling, or leave it if the page is coming later.',
  }
}

const LINE_TONES = {
  faint: 'text-[var(--cms-faint)]',
  ok: 'text-[var(--cms-muted)]',
  warn: 'text-[var(--cms-warn)]',
}

export default function DestinationPicker({
  value,
  onChange,
  placeholder = '/a-page or https://…',
}: {
  value: string
  onChange: (href: string) => void
  placeholder?: string
}) {
  const [destinations, setDestinations] = useState<Destination[]>(cache ?? [])

  useEffect(() => {
    // refetch on mount so a page created a minute ago is offered; the cache
    // only paints instantly while the fresh list arrives
    fetchDestinations().then(setDestinations, () => {
      /* the field still works as free text */
    })
  }, [])

  const groups = [...new Set(destinations.map((d) => d.group))]
  const line = resolutionLine(value, destinations)

  return (
    <div>
      <div className="flex items-center gap-1.5">
        <Input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        {destinations.length > 0 && (
          <Select
            aria-label="Pick a destination on this site"
            title="Pick a destination on this site"
            // an action, not a state: always shows the placeholder, so the box
            // stays the single truth of what the link points at
            value=""
            onChange={(e) => {
              if (e.target.value) onChange(e.target.value)
            }}
            className="max-w-[7.5rem] shrink-0 sm:max-w-[8.5rem]"
          >
            <option value="">Pick…</option>
            {groups.map((group) => (
              <optgroup key={group} label={group}>
                {destinations
                  .filter((d) => d.group === group)
                  .map((d) => (
                    <option key={d.href} value={d.href}>
                      {d.label}
                      {d.offline ? ' — not live yet' : ''}
                    </option>
                  ))}
              </optgroup>
            ))}
          </Select>
        )}
      </div>
      <p className={`mt-1 text-[12px] leading-snug ${LINE_TONES[line.tone]}`}>{line.text}</p>
    </div>
  )
}
