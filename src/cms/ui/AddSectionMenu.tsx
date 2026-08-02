/**
 * The add menu.
 *
 * Each type is shown **rendered by its real component**, from its `starter` —
 * a type without a starter would be an empty card, which is why `starter` is
 * required. Grouped onto shelves by category so the list stays readable.
 */

import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import type { SectionType } from '@shared/content'
import { CATEGORIES, SECTION_CHOICES, SECTION_FIELDS, type Category } from '../fields'
import { Button, Chip } from './chrome'
import LivePreview from './LivePreview'

export default function AddSectionMenu({
  onPick,
  onClose,
}: {
  onPick: (type: SectionType) => void
  onClose: () => void
}) {
  const [shelf, setShelf] = useState<Category | 'All'>('All')

  // Escape closes, like every other dialog the editor's users have met
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const shelves = CATEGORIES.filter((c) => SECTION_CHOICES.some((choice) => choice.category === c))
  const visible = SECTION_CHOICES.filter((c) => shelf === 'All' || c.category === shelf)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add a block"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-[var(--cms-radius-lg)] border border-[var(--cms-line)] bg-[var(--cms-panel)] shadow-[var(--cms-shadow-pop)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--cms-line)] px-4 py-3">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--cms-ink)]">Add a block</h2>
            <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--cms-muted)]">
              Each one is shown as it will really look. It’s added at the bottom, hidden, with example
              words you can change.
            </p>
          </div>
          <Button variant="quiet" size="sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </Button>
        </div>

        <div className="flex flex-wrap gap-1 border-b border-[var(--cms-line)] px-4 py-2">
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

        <div className="grid max-h-[70vh] gap-3 overflow-y-auto p-4 sm:grid-cols-2">
          {visible.map((choice) => (
            <div
              key={choice.type}
              className="rounded-[var(--cms-radius)] border border-[var(--cms-line)] p-2.5"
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
                <Button variant="primary" size="sm" onClick={() => onPick(choice.type)}>
                  Add
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
