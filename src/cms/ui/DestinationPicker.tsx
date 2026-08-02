/**
 * Link fields offer the destinations that actually exist — the pages on this
 * site and the bands on them — rather than asking an editor to remember that
 * the products band answers to `#products`. Free text is always allowed, for
 * addresses elsewhere. (design.md §11)
 */

import { useEffect, useId, useState } from 'react'
import { listDestinations } from '../api'
import type { Destination } from '../types'
import { Input } from './chrome'

let cache: Destination[] | null = null

export default function DestinationPicker({
  value,
  onChange,
  placeholder = '/a-page or https://…',
}: {
  value: string
  onChange: (href: string) => void
  placeholder?: string
}) {
  const listId = useId()
  const [destinations, setDestinations] = useState<Destination[]>(cache ?? [])

  useEffect(() => {
    if (cache) return
    listDestinations().then(
      (list) => {
        cache = list
        setDestinations(list)
      },
      () => {
        /* the field still works as free text */
      },
    )
  }, [])

  const match = destinations.find((d) => d.href === value)

  return (
    <div>
      <Input
        value={value}
        list={listId}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <datalist id={listId}>
        {destinations.map((d) => (
          <option key={d.href} value={d.href}>
            {d.label}
            {d.offline ? ' — not on the site yet' : ''}
          </option>
        ))}
      </datalist>
      {match?.offline && (
        <p className="mt-1 text-[12px] leading-snug text-[var(--cms-warn)]">
          “{match.label}” isn’t on the site right now — this link won’t go anywhere until it is.
        </p>
      )}
    </div>
  )
}
