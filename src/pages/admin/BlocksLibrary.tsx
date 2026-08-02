/**
 * The block library.
 *
 * Every predefined component the site is built from, shown **rendered by its
 * real component** (from its `starter`), grouped onto shelves and searchable.
 * Pick a page to build, then drop any block onto it — the same four operations
 * the page editor offers, gathered in one browsable place so an editor can see
 * the whole kit before they compose with it.
 *
 * A block is always added at the bottom of the chosen page, hidden, with example
 * words — so nothing reaches the public site until it's switched on.
 */

import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Plus, Search } from 'lucide-react'
import type { SectionType } from '@shared/content'
import { addSection, listPages } from '@cms/api'
import { CATEGORIES, SECTION_CHOICES, SECTION_FIELDS, type Category } from '@cms/fields'
import type { PageSummary } from '@cms/types'
import { Button, Chip, Empty, Notice, Select } from '@cms/ui/chrome'
import LivePreview from '@cms/ui/LivePreview'

export default function BlocksLibrary() {
  const [pages, setPages] = useState<PageSummary[] | null>(null)
  const [target, setTarget] = useState('')
  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState<Category | 'All'>('All')
  const [busy, setBusy] = useState<SectionType | null>(null)
  const [added, setAdded] = useState<{ type: SectionType; slug: string } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listPages().then(
      (list) => {
        setPages(list)
        // prefer the home page as the default build target
        setTarget(list.find((p) => p.slug === 'home')?.slug ?? list[0]?.slug ?? '')
      },
      (err: Error) => setError(err.message),
    )
  }, [])

  const shelves = useMemo(
    () => CATEGORIES.filter((c) => SECTION_CHOICES.some((choice) => choice.category === c)),
    [],
  )

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return SECTION_CHOICES.filter((c) => shelf === 'All' || c.category === shelf).filter(
      (c) =>
        !q ||
        c.label.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q),
    )
  }, [query, shelf])

  async function add(type: SectionType) {
    if (!target) return
    setBusy(type)
    setError(null)
    try {
      await addSection(target, type)
      setAdded({ type, slug: target })
      setTimeout(() => setAdded((a) => (a?.type === type ? null : a)), 6000)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const targetPage = pages?.find((p) => p.slug === target)

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
            Blocks
          </h1>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-[var(--cms-muted)]">
            The building blocks every page is made from. Preview each one as it really looks, then
            drop it onto any page. New blocks land at the bottom, hidden, with example words.
          </p>
        </div>
        <span className="text-[12px] text-[var(--cms-faint)]">
          {SECTION_CHOICES.length} blocks
        </span>
      </div>

      {error && (
        <div className="mt-5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {pages && pages.length === 0 ? (
        <div className="mt-6">
          <Empty
            title="No pages to build yet"
            body="Create a page first, then come back here to drop blocks onto it."
          />
          <div className="mt-4">
            <Link to="/admin/new">
              <Button variant="primary">
                <Plus size={14} /> Create a page
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* controls: search · shelves · the page you're building */}
          <div className="sticky top-14 z-10 mt-5 -mx-1 rounded-[var(--cms-radius-xl)] border border-[var(--cms-line)] bg-[var(--cms-glass)] px-3 py-3 backdrop-blur-xl">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <label className="relative min-w-[13rem] flex-1">
                <Search
                  size={14}
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--cms-faint)]"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search blocks…"
                  className="w-full rounded-[var(--cms-radius)] border border-[var(--cms-line-strong)] bg-[var(--cms-panel)] py-1.5 pr-2.5 pl-8 text-[13px] text-[var(--cms-ink)] outline-none transition-colors placeholder:text-[var(--cms-faint)] focus:border-[var(--cms-accent)]"
                />
              </label>

              <div className="flex items-center gap-2">
                <span className="text-[12px] whitespace-nowrap text-[var(--cms-muted)]">
                  Add to
                </span>
                <Select
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  className="max-w-[13rem]"
                >
                  {pages?.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.title}
                      {p.published ? '' : ' — off the site'}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1">
              {(['All', ...shelves] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setShelf(name)}
                  className={`rounded-full px-2.5 py-1 text-[12px] transition-colors ${
                    shelf === name
                      ? 'bg-[var(--cms-accent-soft)] font-medium text-[var(--cms-accent)] ring-1 ring-[var(--cms-accent-line)]'
                      : 'text-[var(--cms-muted)] hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]'
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>

          {visible.length === 0 ? (
            <div className="mt-6">
              <Empty title="Nothing matches" body="Try a different word, or clear the filter." />
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {visible.map((choice) => {
                const meta = SECTION_FIELDS[choice.type]
                const justAdded = added?.type === choice.type
                return (
                  <div
                    key={choice.type}
                    className="group flex flex-col rounded-[var(--cms-radius-xl)] border border-[var(--cms-line)] bg-[var(--cms-panel)] p-3 shadow-[var(--cms-shadow)] transition-colors hover:border-[var(--cms-line-strong)]"
                  >
                    <LivePreview type={choice.type} content={meta.starter} height={260} />

                    <div className="mt-3 flex flex-1 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium text-[var(--cms-ink)]">
                          {choice.label}
                          {meta.sealed && <Chip>Fixed layout</Chip>}
                        </p>
                        <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--cms-muted)]">
                          {choice.description}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--cms-line)] pt-3">
                      <span className="text-[11px] tracking-[0.04em] text-[var(--cms-faint)] uppercase">
                        {choice.category}
                      </span>
                      {justAdded ? (
                        <Link
                          to={`/admin/${added.slug}`}
                          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--cms-ok)] hover:underline"
                        >
                          <Check size={14} /> Added — open page <ArrowRight size={13} />
                        </Link>
                      ) : (
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={busy !== null || !target}
                          onClick={() => add(choice.type)}
                        >
                          <Plus size={14} />
                          {busy === choice.type ? 'Adding…' : 'Add'}
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {targetPage && (
            <p className="mt-6 text-center text-[12px] text-[var(--cms-faint)]">
              Blocks are added to{' '}
              <Link
                to={`/admin/${targetPage.slug}`}
                className="font-medium text-[var(--cms-muted)] hover:text-[var(--cms-ink)] hover:underline"
              >
                {targetPage.title}
              </Link>
              , hidden, ready for you to edit and switch on.
            </p>
          )}
        </>
      )}
    </div>
  )
}
