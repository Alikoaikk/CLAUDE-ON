/**
 * The page editor — two columns.
 *
 *   Left:  the page's CONTENTS in the order YOU are arranging them — your own
 *          drafts overlay the live truth, so your second move builds on your
 *          first. Each row quotes its own words and wears one chip that says
 *          where it stands (Draft / In review / Sent back / Locked by …).
 *   Right: the page ITSELF — name, address, published, page-level switches —
 *          in a sticky rail, saved as one reviewable change.
 *
 * And nothing else. The shelf of every available block used to be printed under
 * the list, which made the commonest screen in the editor four times taller than
 * the page it was editing and put thirty live previews between an editor and the
 * bottom of their own running order. Adding is its own screen — the same one the
 * rail links to — reached with the page carried along, so it lands somewhere.
 *
 * Reorder arrows are disabled only when the order is locked to SOMEBODY ELSE:
 * disabling them whenever any order change exists would kill them for the
 * change's own author — the "moves once, then the button stops working" bug.
 */

import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronDown, ChevronUp, Eye, EyeOff, Plus, Send, Trash2 } from 'lucide-react'
import { PAGE_PROPERTY_KEYS } from '@shared/content'
import type { StoredPage, StoredSection } from '@shared/content'
import { pagePath } from '@shared/routes'
import {
  deletePage,
  deleteSection,
  getPage,
  listPages,
  moveSection,
  savePageMeta,
  saveSection,
  submitChange,
  type CmsError,
  type SaveMode,
} from '@cms/api'
import { sectionRenders } from '@cms/content'
import { sectionExcerpt } from '@cms/excerpt'
import { SECTION_FIELDS, isSectionType, pageFieldGroups } from '@cms/fields'
import SectionForm from '@cms/ui/SectionForm'
import type { PageMetaValue, PageSummary, PendingChange, SectionRowValue } from '@cms/types'

/**
 * The page's properties, lifted out of whatever shape carries them — the stored
 * page, or the editor's own pending change, which have the same keys.
 *
 * `reveal` is deliberately left out: it has its own switch in the rail with its
 * own wording, so letting the schema draw it too would put two controls for one
 * value on the same screen.
 */
const RAIL_KEYS = PAGE_PROPERTY_KEYS.filter((k) => k !== 'reveal')

function propertiesOf(source: object): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const from = source as Record<string, unknown>
  for (const key of RAIL_KEYS) if (from[key] !== undefined) out[key] = from[key]
  return out
}

/** Are two property sets the same? Blank and absent mean the same thing here —
 *  an editor clearing a field must not leave the page looking permanently
 *  dirty just because the input holds "" where the file holds nothing. */
function sameProperties(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const meaningful = (v: unknown) => v !== undefined && v !== '' && v !== false
  return RAIL_KEYS.every((key) => {
    const av = meaningful(a[key]) ? a[key] : undefined
    const bv = meaningful(b[key]) ? b[key] : undefined
    return JSON.stringify(av) === JSON.stringify(bv)
  })
}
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
import { ChangeChip } from '@cms/ui/queue'
import { useSession } from '@cms/ui/session'

/** A row as this editor is working on it: their draft when they have one. */
interface WorkingRow {
  section: StoredSection
  change: PendingChange | null
  /** the values the list should show — the draft's when it is this person's */
  shown: { type: string; visible: boolean; content: unknown; deleted: boolean }
}

function SectionRow({
  slug,
  row,
  index,
  first,
  last,
  moveLocked,
  canEdit,
  onChanged,
  onError,
}: {
  slug: string
  row: WorkingRow
  index: number
  first: boolean
  last: boolean
  /** the order change belongs to somebody else */
  moveLocked: boolean
  canEdit: boolean
  onChanged: () => void
  onError: (message: string) => void
}) {
  const me = useSession()
  const [busy, setBusy] = useState(false)
  const { section, change, shown } = row

  const meta = isSectionType(shown.type) ? SECTION_FIELDS[shown.type] : null
  const label = meta?.label ?? shown.type
  const excerpt = sectionExcerpt({ content: shown.content })
  const renders = sectionRenders({ ...section, content: shown.content, type: shown.type })
  const lockedByOther = change !== null && change.authorId !== me?.id
  const inReview = change !== null && change.authorId === me?.id && change.status === 'submitted'
  const rowLocked = lockedByOther || inReview

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true)
    try {
      await job()
      onChanged()
    } catch (err) {
      onError((err as CmsError).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className={`border-b border-[var(--cms-line)] transition-colors last:border-0 ${
        shown.visible && !shown.deleted
          ? 'hover:bg-[var(--cms-sunken)]/60'
          : 'bg-[var(--cms-warn-soft)]/40'
      }`}
    >
      <div className="flex items-center gap-3 px-3 py-2">
        {/* position number: how editors relate this list to what they see when
            they scroll the site */}
        <span className="w-6 shrink-0 text-right font-[family-name:var(--cms-mono)] text-[12px] text-[var(--cms-faint)] tabular-nums">
          {String(index + 1).padStart(2, '0')}
        </span>

        {canEdit && (
          <div className="flex shrink-0 flex-col">
            <button
              type="button"
              disabled={busy || first || moveLocked}
              aria-label="Move up"
              title={moveLocked ? 'The running order is locked to someone else right now.' : 'Move up'}
              onClick={() => run(() => moveSection(slug, section.id, 'up'))}
              className="rounded px-1 text-[var(--cms-faint)] transition-colors hover:text-[var(--cms-ink)] disabled:opacity-25"
            >
              <ChevronUp size={13} />
            </button>
            <button
              type="button"
              disabled={busy || last || moveLocked}
              aria-label="Move down"
              title={moveLocked ? 'The running order is locked to someone else right now.' : 'Move down'}
              onClick={() => run(() => moveSection(slug, section.id, 'down'))}
              className="rounded px-1 text-[var(--cms-faint)] transition-colors hover:text-[var(--cms-ink)] disabled:opacity-25"
            >
              <ChevronDown size={13} />
            </button>
          </div>
        )}

        {/* The row's OWN WORDS lead. They are what an editor is scanning for —
            the block's type is the same eight labels over and over, and its
            description said the same thing a third time on every line. */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] text-[var(--cms-ink)]">
            {excerpt || <span className="text-[var(--cms-faint)] italic">No words yet</span>}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[var(--cms-faint)]">{label}</span>
            {shown.deleted && <Chip tone="warn">Deletion in your draft</Chip>}
            {!shown.visible && !shown.deleted && <Chip tone="hidden">Hidden</Chip>}
            {shown.visible && !shown.deleted && !renders && <Chip tone="warn">Not appearing</Chip>}
            {!meta && <Chip tone="warn">Unknown block</Chip>}
            <ChangeChip change={change} me={me} />
          </div>
          {/* what the block is for — but only while its own words can't say it */}
          {!excerpt && meta && (
            <p className="truncate text-[12px] text-[var(--cms-faint)]">{meta.description}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {canEdit && !rowLocked && !shown.deleted && (
            <Button
              variant="quiet"
              size="sm"
              disabled={busy}
              aria-label={shown.visible ? 'Hide from the page' : 'Show on the page'}
              title={shown.visible ? 'Hide from the page' : 'Show on the page'}
              onClick={() =>
                run(() =>
                  saveSection(slug, section.id, {
                    content: shown.content,
                    visible: !shown.visible,
                    background: (change?.after as SectionRowValue | null)?.background ?? section.background,
                    reveal: (change?.after as SectionRowValue | null)?.reveal ?? section.reveal,
                  }),
                )
              }
            >
              {shown.visible ? <Eye size={14} /> : <EyeOff size={14} />}
            </Button>
          )}
          {canEdit && !rowLocked && (
            <Button
              variant="quiet"
              size="sm"
              disabled={busy}
              aria-label="Delete this block"
              title="Delete this block"
              onClick={() => run(() => deleteSection(slug, section.id))}
              className="hover:text-[var(--cms-danger)]"
            >
              <Trash2 size={14} />
            </Button>
          )}
          <Link to={`/admin/${slug}/${section.id}`}>
            <Button size="sm">{canEdit && !rowLocked ? 'Edit' : 'Open'}</Button>
          </Link>
        </div>
      </div>

      {shown.visible && !shown.deleted && !renders && (
        <p className="px-3 pb-2 pl-[4.4rem] text-[12px] leading-relaxed text-[var(--cms-danger)]">
          This block is switched on but does not appear on the site, because something it needs is
          missing or empty. Open Edit and fill in every field, then save — it will come back on its
          own.
        </p>
      )}
    </div>
  )
}

export default function PageEditor() {
  const { slug = '' } = useParams()
  const me = useSession()
  const [page, setPage] = useState<StoredPage | null>(null)
  const [changes, setChanges] = useState<PendingChange[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [published, setPublished] = useState(false)
  const [pageReveal, setPageReveal] = useState(true)
  /* Every other page property, held as ONE object — the same way a section's
     content is — so the schema-driven rail can write to it without this file
     growing a useState per property. */
  const [properties, setProperties] = useState<Record<string, unknown>>({})
  const [pages, setPages] = useState<PageSummary[]>([])
  const [metaLoaded, setMetaLoaded] = useState(false)
  const [savedMeta, setSavedMeta] = useState<SaveMode | null>(null)

  const canEdit = me?.capabilities.includes('edit_content') ?? false

  const load = useCallback(() => {
    getPage(slug).then(
      ({ page: p, changes: c }) => {
        setPage(p)
        setChanges(c)
        if (p && !metaLoaded) {
          // the page rail's working copy: your own page draft when you have one
          const pageChange = c.find((ch) => ch.target.kind === 'page')
          const meta = (
            pageChange && pageChange.authorId === me?.id && pageChange.after
              ? pageChange.after
              : p
          ) as PageMetaValue
          setTitle(meta.title)
          setDescription(meta.description ?? '')
          setPublished(Boolean(meta.published))
          setPageReveal(meta.reveal !== false)
          setProperties(propertiesOf(meta))
          setMetaLoaded(true)
        }
      },
      (err: Error) => setError(err.message),
    )
  }, [slug, metaLoaded, me?.id])

  useEffect(load, [load])

  // the parent dropdown offers the other pages, so it can never name one that
  // does not exist — and never this page, which would parent itself
  useEffect(() => {
    listPages().then(setPages, () => setPages([]))
  }, [])

  if (error && !page) return <Notice tone="error">{error}</Notice>
  if (!page) return <p className="text-[13px] text-[var(--cms-muted)]">Opening…</p>

  const orderChange = changes.find((c) => c.target.kind === 'order') ?? null
  const pageChange = changes.find((c) => c.target.kind === 'page') ?? null
  const moveLocked =
    (orderChange !== null && orderChange.authorId !== me?.id) ||
    (orderChange !== null &&
      orderChange.authorId === me?.id &&
      orderChange.status === 'submitted')

  // ---- your working view: your drafts laid over the live truth ----
  const byId = new Map(page.sections.map((s) => [s.id, s]))
  const rowChange = (id: string) =>
    changes.find((c) => c.target.kind === 'section' && c.target.sectionId === id) ?? null

  const order =
    orderChange && orderChange.authorId === me?.id && Array.isArray(orderChange.after)
      ? (orderChange.after as string[]).filter((id) => byId.has(id))
      : page.sections.map((s) => s.id)
  for (const s of page.sections) if (!order.includes(s.id)) order.push(s.id)

  const rows: WorkingRow[] = order.map((id) => {
    const section = byId.get(id)!
    const change = rowChange(id)
    const mine = change !== null && change.authorId === me?.id
    const after = mine ? (change!.after as SectionRowValue | null) : undefined
    return {
      section,
      change,
      shown:
        after === null
          ? { type: section.type, visible: false, content: section.content, deleted: true }
          : after
            ? { type: after.type, visible: Boolean(after.visible), content: after.content, deleted: false }
            : { type: section.type, visible: section.visible, content: section.content, deleted: false },
    }
  })

  const hiddenCount = rows.filter((r) => !r.shown.visible && !r.shown.deleted).length
  // the real address, parent included — a summary that guessed from the slug
  // alone told editors a lesson lived at /models when it answers at
  // /claude-code/models
  const address = pagePath(page)
  // the add screen, told which page it is adding to, so "Add" lands somewhere
  const addBlockHref = `/admin/blocks?to=${encodeURIComponent(slug)}`

  const metaDirty =
    metaLoaded &&
    (title !== page.title ||
      description !== (page.description ?? '') ||
      published !== page.published ||
      pageReveal !== (page.reveal !== false) ||
      !sameProperties(properties, propertiesOf(page)))

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await job()
      load()
    } catch (err) {
      setError((err as CmsError).message)
    } finally {
      setBusy(false)
    }
  }

  const metaSavedLine: Record<SaveMode, string> = {
    live: 'Saved — it’s on the site.',
    staged: 'Saved to your draft. Send it to Review to go live.',
    reverted: 'Back to what’s live.',
    blocked: '',
  }

  return (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">{page.title}</h1>
        <a
          href={address}
          target="_blank"
          rel="noreferrer"
          title="Open this page on the site"
          className="rounded-[var(--cms-radius)] transition-colors hover:bg-[var(--cms-sunken)]"
        >
          <Mono>{address}</Mono>
        </a>
        {page.published ? <Chip tone="live">On the site</Chip> : <Chip tone="hidden">Off the site</Chip>}
        <ChangeChip change={pageChange} me={me} />
        {orderChange && <ChangeChip change={orderChange} me={me} />}
      </div>

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {!page.published && canEdit && (
        <div className="mt-4">
          <Notice tone="info">
            This page is off the site, so it’s a private workspace: everything saves directly.
            Build it, then switch it on in the rail — that one change goes to Review.
          </Notice>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* ---------------------------- the CONTENTS ---------------------------- */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <GroupLabel>What’s on this page</GroupLabel>
              <span className="text-[12px] text-[var(--cms-faint)] tabular-nums">
                {rows.length === 1 ? '1 block' : `${rows.length} blocks`}
                {hiddenCount > 0 && ` · ${hiddenCount} hidden`}
              </span>
            </div>
            {canEdit && (
              <Link to={addBlockHref}>
                <Button variant="primary" size="sm">
                  <Plus size={14} /> Add a block
                </Button>
              </Link>
            )}
          </div>

          {rows.length === 0 ? (
            <Empty
              title="This page is empty"
              body="Pick a block from the library and it lands here. New blocks start hidden, so you can get the words right before anyone sees them."
              action={
                canEdit ? (
                  <Link to={addBlockHref}>
                    <Button variant="primary" size="sm">
                      <Plus size={14} /> Add the first block
                    </Button>
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <Panel className="overflow-hidden">
              {rows.map((row, i) => (
                <SectionRow
                  key={row.section.id}
                  slug={slug}
                  row={row}
                  index={i}
                  first={i === 0}
                  last={i === rows.length - 1}
                  moveLocked={moveLocked}
                  canEdit={canEdit}
                  onChanged={load}
                  onError={setError}
                />
              ))}
            </Panel>
          )}

          {orderChange && orderChange.authorId === me?.id && orderChange.status !== 'submitted' && (
            <div className="mt-2 flex items-center gap-2">
              <p className="text-[12px] text-[var(--cms-muted)]">
                This running order is your draft — the site keeps the old order until it’s approved.
              </p>
              <Button
                variant="secondary"
                size="sm"
                disabled={busy}
                onClick={() => run(() => submitChange(orderChange.target))}
              >
                <Send size={12} /> Send to Review
              </Button>
            </div>
          )}

          {canEdit && rows.length > 0 && (
            <div className="mt-3 flex items-center gap-2 px-1">
              <Link to={addBlockHref}>
                <Button variant="secondary" size="sm">
                  <Plus size={14} /> Add a block
                </Button>
              </Link>
              <p className="text-[12px] text-[var(--cms-faint)]">
                It lands at the bottom, hidden, with example words.
              </p>
            </div>
          )}
        </div>

        {/* ------------------------------ the PAGE ------------------------------ */}
        <div className="cms-scroll lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain">
          <Panel className="space-y-4 p-4">
            <GroupLabel>This page</GroupLabel>

            <fieldset
              disabled={!canEdit || (pageChange !== null && pageChange.authorId !== me?.id)}
              className="space-y-4 disabled:opacity-70"
            >
              <div>
                <Toggle
                  checked={published}
                  onChange={setPublished}
                  onLabel="On the site"
                  offLabel="Off the site"
                />
                <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--cms-faint)]">
                  {published
                    ? 'Anyone can reach this page.'
                    : 'Only editors can see this. Nothing is deleted while it’s off.'}
                </p>
              </div>

              <Field label="Page name">
                <Input value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>

              <Field label="Description" hint="A sentence for search results.">
                <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </Field>

              <div>
                <Toggle
                  checked={pageReveal}
                  onChange={setPageReveal}
                  onLabel="Blocks animate in"
                  offLabel="Blocks appear still"
                />
                <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--cms-faint)]">
                  The whole page’s entrance animation. Each block can also turn its own off.
                </p>
              </div>

              {/* The rest of the page's properties, drawn from their schema —
                  the same machinery every section form uses, so adding one is a
                  data change rather than more form code here. */}
              {pageFieldGroups(
                pages.filter((candidate) => candidate.slug !== slug),
              ).map((group) => (
                <div key={group.label} className="space-y-3 border-t border-[var(--cms-line)] pt-4">
                  <GroupLabel>{group.label}</GroupLabel>
                  <SectionForm
                    fields={group.fields}
                    content={properties}
                    onChange={setProperties}
                  />
                </div>
              ))}

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={busy || !metaDirty}
                  onClick={() =>
                    run(async () => {
                      const { mode } = await savePageMeta(slug, {
                        title,
                        description,
                        published,
                        properties: { ...properties, reveal: pageReveal },
                      })
                      setSavedMeta(mode)
                      setMetaLoaded(false)
                      setTimeout(() => setSavedMeta(null), 4000)
                    })
                  }
                >
                  Save
                </Button>
                {pageChange &&
                  pageChange.authorId === me?.id &&
                  pageChange.status !== 'submitted' &&
                  !metaDirty && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => run(() => submitChange(pageChange.target))}
                    >
                      <Send size={12} /> Send to Review
                    </Button>
                  )}
                <span aria-live="polite" className="text-[12px]">
                  {savedMeta && savedMeta !== 'blocked' && (
                    <span className="text-[var(--cms-ok)]">{metaSavedLine[savedMeta]}</span>
                  )}
                </span>
              </div>
            </fieldset>

            <div className="border-t border-[var(--cms-line)] pt-3">
              <p className="text-[13px] font-medium text-[var(--cms-ink)]">Web address</p>
              <p className="mt-0.5">
                <Mono>{address}</Mono>
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--cms-faint)]">
                {page.parent
                  ? 'Built from “Sits under” and this page’s own word. Its own word can’t be changed — links and bookmarks already point here.'
                  : 'This page’s own word can’t be changed — links and bookmarks already point here. Putting it under another page moves the address.'}
              </p>
            </div>

            {slug !== 'home' && canEdit && (
              <div className="border-t border-[var(--cms-line)] pt-3">
                {confirmingDelete ? (
                  <div className="space-y-2.5">
                    <p className="text-[13px] leading-relaxed text-[var(--cms-ink)]">
                      {page.published
                        ? 'This page is on the site — take it off the site first (that change goes through Review), then delete it.'
                        : `Delete “${page.title}” and everything on it? This can’t be undone from here — and links elsewhere that point at it can’t be found for you, so they will simply stop working.`}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {!page.published && (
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
                      )}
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
                  <Button variant="dangerQuiet" size="sm" onClick={() => setConfirmingDelete(true)}>
                    <Trash2 size={13} /> Delete this page
                  </Button>
                )}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
