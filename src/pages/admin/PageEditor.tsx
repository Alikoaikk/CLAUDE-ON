/**
 * The page editor — two columns.
 *
 *   Left:  the page's CONTENTS, top to bottom in page order. Each row quotes
 *          its own words, because fifteen rows labelled "Card grid" are
 *          indistinguishable to someone who thinks in headlines.
 *   Right: the page ITSELF — a sticky rail for the things that are about the
 *          whole page, reachable from anywhere in a long list.
 */

import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, Eye, EyeOff, Plus, Trash2 } from 'lucide-react'
import type { StoredPage, StoredSection } from '@shared/content'
import {
  addSection,
  deletePage,
  deleteSection,
  getPage,
  moveSection,
  setPublished,
  setSectionVisible,
  updatePageMeta,
} from '@cms/api'
import { sectionRenders } from '@cms/content'
import { sectionExcerpt } from '@cms/excerpt'
import { SECTION_FIELDS, isSectionType } from '@cms/fields'
import {
  Button,
  Chip,
  Empty,
  Field,
  GroupLabel,
  Input,
  Mono,
  Notice,
  Panel,
  Textarea,
  Toggle,
} from '@cms/ui/chrome'
import AddSectionMenu from '@cms/ui/AddSectionMenu'

function SectionRow({
  slug,
  section,
  first,
  last,
  onChanged,
}: {
  slug: string
  section: StoredSection
  first: boolean
  last: boolean
  onChanged: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  // `type` came off disk, so it may be one this build doesn't know
  const label = isSectionType(section.type) ? SECTION_FIELDS[section.type].label : section.type
  const known = isSectionType(section.type)
  const excerpt = sectionExcerpt(section)

  // the editor runs the *same validator the site runs*
  const renders = sectionRenders(section)

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await job()
      onChanged()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={`border-b border-[var(--cms-line)] last:border-0 ${
        section.visible ? '' : 'bg-[var(--cms-warn-soft)]/40'
      }`}
    >
      <div className="flex items-center gap-3 px-3 py-2">
        {/* reorder, tight against the row it moves */}
        <div className="flex shrink-0 flex-col">
          <button
            type="button"
            disabled={busy || first}
            aria-label="Move up"
            onClick={() => run(() => moveSection(slug, section.id, 'up'))}
            className="rounded px-1 text-[var(--cms-faint)] transition-colors hover:text-[var(--cms-ink)] disabled:opacity-25"
          >
            <ChevronUp size={13} />
          </button>
          <button
            type="button"
            disabled={busy || last}
            aria-label="Move down"
            onClick={() => run(() => moveSection(slug, section.id, 'down'))}
            className="rounded px-1 text-[var(--cms-faint)] transition-colors hover:text-[var(--cms-ink)] disabled:opacity-25"
          >
            <ChevronDown size={13} />
          </button>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[var(--cms-faint)]">{label}</span>
            {!section.visible && <Chip tone="hidden">Hidden</Chip>}
            {section.visible && !renders && <Chip tone="warn">Not appearing</Chip>}
            {!known && <Chip tone="warn">Unknown block</Chip>}
          </div>
          <p className="truncate text-[13px] text-[var(--cms-ink)]">
            {excerpt || <span className="text-[var(--cms-faint)] italic">No words yet</span>}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant="quiet"
            size="sm"
            disabled={busy}
            aria-label={section.visible ? 'Hide from the page' : 'Show on the page'}
            title={section.visible ? 'Hide from the page' : 'Show on the page'}
            onClick={() => run(() => setSectionVisible(slug, section.id, !section.visible))}
          >
            {section.visible ? <Eye size={14} /> : <EyeOff size={14} />}
          </Button>
          <Button
            variant="quiet"
            size="sm"
            disabled={busy}
            aria-label="Delete this block"
            onClick={() => setConfirming(true)}
            className="hover:text-[var(--cms-danger)]"
          >
            <Trash2 size={14} />
          </Button>
          <Link to={`/admin/${slug}/${section.id}`}>
            <Button size="sm">Edit</Button>
          </Link>
        </div>
      </div>

      {section.visible && !renders && (
        <p className="px-3 pb-2 pl-[2.6rem] text-[12px] leading-relaxed text-[var(--cms-danger)]">
          Switched on, but still missing something it needs — so it isn’t showing on the page. Open
          it to see what.
        </p>
      )}

      {confirming && (
        <div className="mx-3 mb-2 rounded-[var(--cms-radius)] border border-[var(--cms-danger)]/30 bg-[var(--cms-danger-soft)] p-3">
          <p className="text-[13px] text-[var(--cms-ink)]">
            Delete this block for good? Hiding it keeps the words in case you want them back.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={() => {
                setConfirming(false)
                void run(() => setSectionVisible(slug, section.id, false))
              }}
            >
              Hide it instead
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={busy}
              onClick={() => run(() => deleteSection(slug, section.id))}
            >
              Delete for good
            </Button>
            <Button variant="quiet" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function PageEditor() {
  const { slug = '' } = useParams()
  const [page, setPage] = useState<StoredPage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [savedMeta, setSavedMeta] = useState(false)

  const load = useCallback(() => {
    getPage(slug).then(
      (p) => {
        setPage(p)
        if (p) {
          setTitle(p.title)
          setDescription(p.description ?? '')
        }
      },
      (err: Error) => setError(err.message),
    )
  }, [slug])

  useEffect(load, [load])

  if (error) return <Notice tone="error">{error}</Notice>
  if (!page) return <p className="text-[13px] text-[var(--cms-muted)]">Opening…</p>

  const sections = page.sections
  const metaDirty = title !== page.title || description !== (page.description ?? '')

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await job()
      load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[19px] font-semibold text-[var(--cms-ink)]">{page.title}</h1>
        <Mono>{slug === 'home' ? '/' : `/${slug}`}</Mono>
        {page.published ? <Chip tone="live">On the site</Chip> : <Chip tone="hidden">Off the site</Chip>}
      </div>

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        {/* ---------------------------- the CONTENTS ---------------------------- */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <GroupLabel>What’s on this page</GroupLabel>
            <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
              <Plus size={14} /> Add a block
            </Button>
          </div>

          {sections.length === 0 ? (
            <Empty
              title="This page is empty"
              body="Add your first block. New blocks start hidden, so you can get the words right before anyone sees them."
            />
          ) : (
            <Panel className="overflow-hidden">
              {sections.map((section, i) => (
                <SectionRow
                  key={section.id}
                  slug={slug}
                  section={section}
                  first={i === 0}
                  last={i === sections.length - 1}
                  onChanged={load}
                />
              ))}
            </Panel>
          )}
        </div>

        {/* ------------------------------ the PAGE ------------------------------ */}
        <div className="lg:sticky lg:top-[4.5rem] lg:self-start">
          <Panel className="space-y-4 p-4">
            <GroupLabel>This page</GroupLabel>

            <div>
              <Toggle
                checked={page.published}
                disabled={busy}
                onChange={(next) => run(() => setPublished(slug, next))}
                onLabel="On the site"
                offLabel="Off the site"
              />
              <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--cms-faint)]">
                {page.published
                  ? 'Anyone can reach this page.'
                  : 'Only you can see this. Nothing is deleted while it’s off.'}
              </p>
            </div>

            <Field label="Page name">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>

            <Field label="Description" hint="A sentence for search results.">
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>

            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                disabled={busy || !metaDirty}
                onClick={() =>
                  run(async () => {
                    await updatePageMeta(slug, title, description)
                    setSavedMeta(true)
                    setTimeout(() => setSavedMeta(false), 2500)
                  })
                }
              >
                Save
              </Button>
              {savedMeta && <span className="text-[12px] text-[var(--cms-ok)]">Saved</span>}
            </div>

            <div className="border-t border-[var(--cms-line)] pt-3">
              <p className="text-[13px] font-medium text-[var(--cms-ink)]">Web address</p>
              <p className="mt-0.5">
                <Mono>{slug === 'home' ? '/' : `/${slug}`}</Mono>
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--cms-faint)]">
                This can’t be changed — links and bookmarks already point here.
              </p>
            </div>

            {slug !== 'home' && (
              <div className="border-t border-[var(--cms-line)] pt-3">
                {confirmingDelete ? (
                  <div className="space-y-2.5">
                    <p className="text-[13px] leading-relaxed text-[var(--cms-ink)]">
                      Delete “{page.title}” and everything on it? This can’t be undone from here.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => {
                          setConfirmingDelete(false)
                          void run(() => setPublished(slug, false))
                        }}
                      >
                        Take it off the site instead
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            await deletePage(slug)
                            window.location.assign('/admin')
                          })
                        }
                      >
                        Delete for good
                      </Button>
                      <Button
                        variant="quiet"
                        size="sm"
                        disabled={busy}
                        onClick={() => setConfirmingDelete(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="dangerQuiet"
                    size="sm"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 size={13} /> Delete this page
                  </Button>
                )}
              </div>
            )}
          </Panel>
        </div>
      </div>

      {adding && (
        <AddSectionMenu
          onClose={() => setAdding(false)}
          onPick={(type) =>
            run(async () => {
              await addSection(slug, type)
              setAdding(false)
            })
          }
        />
      )}
    </div>
  )
}
