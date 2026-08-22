/**
 * The add menu — below the page's contents, shelved by category.
 *
 * Each type is shown **rendered by its real component**, from its `starter` —
 * a type without a starter would be an empty card, which is why `starter` is
 * required. Frames load lazily as they scroll near, so the shelves cost
 * nothing until looked at.
 */

import { useState } from 'react'
import { Plus } from 'lucide-react'
import type { SectionType } from '@shared/content'
import { CATEGORIES, SECTION_CHOICES, SECTION_FIELDS, type Category } from '../fields'
import { Button, Chip } from './chrome'
import LivePreview from './LivePreview'

export default function AddSectionMenu({
  onPick,
  busy,
}: {
  onPick: (type: SectionType) => void
  busy?: boolean
}) {
  const [shelf, setShelf] = useState<Category | 'All'>('All')

  const shelves = CATEGORIES.filter((c) => SECTION_CHOICES.some((choice) => choice.category === c))
  const visible = SECTION_CHOICES.filter((c) => shelf === 'All' || c.category === shelf)

  return (
    <section aria-label="Add a block">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--cms-ink)]">Add a block</h2>
          <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--cms-muted)]">
            Each one is shown as it will really look. It’s added at the bottom, hidden, with example
            words you can change.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {(['All', ...shelves] as const).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setShelf(name)}
              className={`rounded-[var(--cms-radius)] px-2.5 py-1 text-[12px] transition-colors ${
                shelf === name
                  ? 'bg-[var(--cms-accent-soft)] font-medium text-[var(--cms-accent)]'
                  : 'text-[var(--cms-muted)] hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {visible.map((choice) => (
          <div
            key={choice.type}
            className="rounded-[var(--cms-radius-lg)] border border-[var(--cms-line)] bg-[var(--cms-panel)] p-2.5"
          >
            <LivePreview
              type={choice.type}
              content={SECTION_FIELDS[choice.type].starter}
              height={280}
            />
            <div className="mt-2.5 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-[var(--cms-ink)]">
                  {choice.label}
                  {SECTION_FIELDS[choice.type].sealed && <Chip>Fixed layout</Chip>}
                </p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--cms-muted)]">
                  {choice.description}
                </p>
              </div>
              <Button variant="primary" size="sm" disabled={busy} onClick={() => onPick(choice.type)}>
                <Plus size={13} /> Add
              </Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
