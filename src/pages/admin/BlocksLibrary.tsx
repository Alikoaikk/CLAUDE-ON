/**
 * The block library — and the ONE screen a block is added from.
 *
 * Every predefined component the site is built from, shown **rendered by its
 * real component** (from its `starter`), shelved by category and searchable.
 * Pick the page you are building, then drop any block onto it.
 *
 * It is reached two ways, and the difference matters:
 *   - browsing, from the rail — "what can this site be made of?"
 *   - `?to=<slug>`, from a page editor's "Add a block" — the page comes with
 *     you, so every Add lands somewhere and the way back is on screen. That
 *     shelf used to be printed under the page's own running order, where thirty
 *     live previews sat between an editor and the bottom of their list.
 *
 * A block is always added at the bottom of the chosen page, hidden, with
 * example words — so nothing reaches the public site until it's switched on.
 */

import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Plus, Search, X } from 'lucide-react'
import type { SectionType } from '@shared/content'
import { pagePath } from '@shared/routes'
import { addSection, listPages } from '@cms/api'
import { CATEGORIES, SECTION_CHOICES, SECTION_FIELDS, type Category } from '@cms/fields'
import type { PageSummary } from '@cms/types'
import { Button, Chip, Empty, Mono, Notice, Panel, Select } from '@cms/ui/chrome'
import LivePreview from '@cms/ui/LivePreview'

export default function BlocksLibrary() {
  const [params, setParams] = useSearchParams()
  const from = params.get('to') ?? ''

  const [pages, setPages] = useState<PageSummary[] | null>(null)
  const [target, setTarget] = useState(from)
  const [query, setQuery] = useState('')
  const [shelf, setShelf] = useState<Category | 'All'>('All')
  const [busy, setBusy] = useState<SectionType | null>(null)
  const [added, setAdded] = useState<{ type: SectionType; slug: string } | null>(null)
  /** how many landed during THIS visit — the reason to walk back to the page */
  const [addedCount, setAddedCount] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listPages().then(
      (list) => {
        setPages(list)
        setTarget((current) => {
          if (current && list.some((p) => p.slug === current)) return current
          // prefer the home page as the default build target
          return list.find((p) => p.slug === 'home')?.slug ?? list[0]?.slug ?? ''
        })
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
      setAddedCount((n) => n + 1)
      setTimeout(() => setAdded((a) => (a?.type === type ? null : a)), 6000)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(null)
    }
  }

  const targetPage = pages?.find((p) => p.slug === target)
  /** the page this screen was opened FROM, when it was opened from one */
  const fromPage = pages?.find((p) => p.slug === from) ?? null
  const filtering = query.trim() !== '' || shelf !== 'All'

  /** Leaving the errand behind — back to plain browsing, same screen. */
  const clearErrand = () => {
    params.delete('to')
    setParams(params, { replace: true })
  }

  return (
    <div>
      {fromPage && (
        <Link
          to={`/admin/${fromPage.slug}`}
          className="inline-flex items-center gap-1.5 text-[13px] text-[var(--cms-muted)] transition-colors hover:text-[var(--cms-ink)]"
        >
          <ArrowLeft size={14} /> {fromPage.title}
        </Link>
      )}

      <div className={`flex flex-wrap items-end justify-between gap-3 ${fromPage ? 'mt-3' : ''}`}>
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">
            {fromPage ? `Add a block to ${fromPage.title}` : 'Blocks'}
          </h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[var(--cms-muted)]">
            {fromPage
              ? 'Every block is shown as it really looks. The one you pick lands at the bottom of the page, hidden, with example words you can change.'
              : 'The building blocks every page is made from. Preview each one as it really looks, then drop it onto any page. New blocks land at the bottom, hidden, with example words.'}
          </p>
        </div>
        <span className="text-[12px] text-[var(--cms-faint)] tabular-nums">
          {filtering ? `${visible.length} of ${SECTION_CHOICES.length}` : `${SECTION_CHOICES.length} blocks`}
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
            action={
              <Link to="/admin/new">
                <Button variant="primary">
                  <Plus size={14} /> Create a page
                </Button>
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* controls: the page you're building · search · shelves.
              `top-14` is the fixed bar's own height — anything less and the bar
              slides underneath it on the way down. */}
          <div className="sticky top-14 z-10 mt-5 rounded-[var(--cms-radius-xl)] border border-[var(--cms-line)] bg-[var(--cms-glass)] px-3 py-3 shadow-[var(--cms-shadow)] backdrop-blur-xl">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <label className="relative min-w-[14rem] flex-1">
                <Search
                  size={14}
                  aria-hidden
                  className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-[var(--cms-faint)]"
                />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search blocks…"
                  aria-label="Search blocks"
                  className="w-full rounded-[var(--cms-radius)] border border-[var(--cms-line-strong)] bg-[var(--cms-panel)] py-1.5 pr-8 pl-8 text-[13px] text-[var(--cms-ink)] outline-none transition-colors placeholder:text-[var(--cms-faint)] focus:border-[var(--cms-accent)]"
                />
                {query && (
                  <button
                    type="button"
                    aria-label="Clear the search"
                    onClick={() => setQuery('')}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded text-[var(--cms-faint)] transition-colors hover:text-[var(--cms-ink)]"
                  >
                    <X size={14} />
                  </button>
                )}
              </label>

              <div className="flex items-center gap-2">
                <span className="text-[12px] whitespace-nowrap text-[var(--cms-muted)]">
                  Add to
                </span>
                {fromPage ? (
                  // the errand is fixed: the page came with you, and quietly
                  // swapping it under an editor mid-flow is how blocks end up
                  // on the wrong page
                  <span className="inline-flex items-center gap-2">
                    <Chip tone="info">{fromPage.title}</Chip>
                    <button
                      type="button"
                      onClick={clearErrand}
                      className="rounded text-[12px] text-[var(--cms-faint)] underline-offset-2 transition-colors hover:text-[var(--cms-ink)] hover:underline"
                    >
                      change
                    </button>
                  </span>
                ) : (
                  // the address rides in the option itself: a page's name and
                  // where it answers are one fact, and a second control holding
                  // half of it reads as a stray slash beside the first
                  <Select
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    aria-label="The page blocks are added to"
                    className="max-w-[19rem]"
                  >
                    {pages?.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.title} — {pagePath(p)}
                        {p.published ? '' : ' (off the site)'}
                      </option>
                    ))}
                  </Select>
                )}
                {fromPage && <Mono>{pagePath(fromPage)}</Mono>}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1">
              {(['All', ...shelves] as const).map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setShelf(name)}
                  aria-pressed={shelf === name}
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
              <Empty
                title="Nothing matches"
                body="Try a different word, or clear the filter."
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setQuery('')
                      setShelf('All')
                    }}
                  >
                    Show every block
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="mt-5 grid items-start gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {visible.map((choice) => {
                const meta = SECTION_FIELDS[choice.type]
                const justAdded = added?.type === choice.type
                return (
                  <div
                    key={choice.type}
                    className="group flex flex-col rounded-[var(--cms-radius-xl)] border border-[var(--cms-line)] bg-[var(--cms-panel)] p-3 shadow-[var(--cms-shadow)] transition-colors hover:border-[var(--cms-line-strong)]"
                  >
                    {/* no height: a card is a desktop window on the block */}
                    <LivePreview type={choice.type} content={meta.starter} />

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

          {/* The way back, once there is something to go back to. It floats,
              because by then the editor is a long way down a long grid and the
              page they were building is off the top of the screen. */}
          {addedCount > 0 && targetPage && (
            <div className="pointer-events-none sticky bottom-4 z-10 mt-4 flex justify-center">
              <Panel className="pointer-events-auto flex items-center gap-3 px-3 py-2">
                <span className="text-[13px] text-[var(--cms-ink)]">
                  {addedCount === 1 ? '1 block added' : `${addedCount} blocks added`} to{' '}
                  <span className="font-medium">{targetPage.title}</span>
                </span>
                <Link to={`/admin/${targetPage.slug}`}>
                  <Button variant="primary" size="sm">
                    Open the page <ArrowRight size={13} />
                  </Button>
                </Link>
              </Panel>
            </div>
          )}
        </>
      )}
    </div>
  )
}
