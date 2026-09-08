/**
 * The section edit screen — two columns, and the split is semantic.
 *
 *   Left:  the words, pictures and lists.
 *   Right: a sticky rail — the "This block" facts, then each row property as
 *          a CARD OF ITS OWN (showing, background, entrance animation):
 *          switches are a different kind of decision from writing. Then the
 *          schema settings and the delete zone.
 *
 * ONE preview, not two. A frame used to sit above the form redrawing as you
 * typed, while the save bar also offered a full-screen one — the same picture
 * twice, and the small copy was the one that could not be judged: a band read
 * at a third of its size answers "is a hero there", not "does this hero look
 * right". The form starts at the first field; Preview shows the band properly
 * when you want to look.
 *
 * What you edit here is your WORKING COPY: when a change would alter what the
 * public sees, saving updates your draft and the live site stays put until a
 * reviewer approves it. Your second edit builds on your first, never on live.
 * The save bar says which of those happened, every time.
 */

import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, Send, Trash2, Undo2 } from 'lucide-react'
import type { SectionType, StoredPage, StoredSection } from '@shared/content'
import { SECTION_SURFACES } from '@shared/content'
import { pagePath } from '@shared/routes'
import {
  deleteSection,
  getPage,
  saveSection,
  submitChange,
  withdrawChange,
  type CmsError,
  type SaveMode,
} from '@cms/api'
import { parseContent } from '@cms/content'
import { SECTION_FIELDS, isSectionType, isSetting } from '@cms/fields'
import type { PendingChange, SectionRowValue } from '@cms/types'
import { Button, Chip, GroupLabel, Mono, Notice, Panel, Toggle } from '@cms/ui/chrome'
import { useSession } from '@cms/ui/session'
import SectionForm from '@cms/ui/SectionForm'
import PreviewDialog from '@cms/ui/PreviewDialog'

type Content = Record<string, unknown>

interface Row {
  content: Content
  visible: boolean
  background?: string
  reveal?: boolean
}

const SURFACE_LABELS: Record<string, string> = {
  tint: 'Tinted',
  panel: 'Panel',
  elevated: 'Raised',
}

const rowOf = (value: SectionRowValue | StoredSection): Row => ({
  content: (value.content ?? {}) as Content,
  visible: Boolean(value.visible),
  ...(typeof value.background === 'string' ? { background: value.background } : {}),
  ...(value.reveal === false ? { reveal: false as const } : {}),
})

export default function SectionEditor() {
  const { slug = '', sectionId = '' } = useParams()
  const navigate = useNavigate()
  const me = useSession()
  const [page, setPage] = useState<StoredPage | null>(null)
  const [change, setChange] = useState<PendingChange | null>(null)
  const [row, setRow] = useState<Row | null>(null)
  const [initial, setInitial] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [savedAs, setSavedAs] = useState<SaveMode | null>(null)
  const [confirming, setConfirming] = useState(false)

  const canEdit = me?.capabilities.includes('edit_content') ?? false

  const load = useCallback(
    (fresh = false) => {
      getPage(slug).then(
        ({ page: p, changes }) => {
          setPage(p)
          const section = p?.sections.find((s) => s.id === sectionId)
          const pendingHere =
            changes.find(
              (c) => c.target.kind === 'section' && c.target.sectionId === sectionId,
            ) ?? null
          setChange(pendingHere)
          if (section && (fresh || row === null)) {
            // your working copy: your own unapproved version when you have one,
            // so a second edit builds on the first rather than reverting to live
            const mine = pendingHere && pendingHere.authorId === me?.id
            const start =
              mine && pendingHere.after !== null
                ? rowOf(pendingHere.after as SectionRowValue)
                : rowOf(section)
            setRow(start)
            setInitial(JSON.stringify(start))
          }
        },
        (err: Error) => setError(err.message),
      )
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug, sectionId, me?.id],
  )

  useEffect(load, [load])

  if (error && !page) return <Notice tone="error">{error}</Notice>
  if (!page || row === null) {
    return <p className="text-[13px] text-[var(--cms-muted)]">Opening…</p>
  }

  const section = page.sections.find((s) => s.id === sectionId)
  if (!section) return <Notice tone="error">That block isn’t on this page any more.</Notice>
  if (!isSectionType(section.type)) {
    return (
      <Notice tone="error">This page holds a block type the site doesn’t know: “{section.type}”.</Notice>
    )
  }

  const type = section.type as SectionType
  const meta = SECTION_FIELDS[type]
  const position = page.sections.findIndex((s) => s.id === sectionId) + 1
  const hasSettings = meta.fields.some(isSetting)
  const renders = parseContent(type, row.content) !== null
  const dirty = initial !== null && JSON.stringify(row) !== initial

  // where this band sits on the real site. A block's own `anchorId` wins over
  // the type's, the same rule the destination picker follows — so the link
  // lands ON the band rather than at the top of a long page.
  const ownAnchor =
    typeof row.content.anchorId === 'string' ? (row.content.anchorId as string).trim() : ''
  const anchor = ownAnchor || meta.anchor
  const liveHref = `${pagePath(page)}${anchor ? `#${anchor}` : ''}`

  const mine = change !== null && change.authorId === me?.id
  const lockedByOther = change !== null && !mine
  const inReview = mine && change!.status === 'submitted'
  const readOnly = !canEdit || lockedByOther || inReview

  const set = (patch: Partial<Row>) => setRow((r) => (r ? { ...r, ...patch } : r))

  async function run(job: () => Promise<unknown>, refresh = true) {
    setBusy(true)
    setError(null)
    try {
      await job()
      if (refresh) load(true)
    } catch (err) {
      setError((err as CmsError).message)
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!row) return
    setBusy(true)
    setError(null)
    try {
      const { mode } = await saveSection(slug, sectionId, {
        content: row.content,
        visible: row.visible,
        background: row.background,
        reveal: row.reveal,
      })
      setSavedAs(mode)
      setInitial(JSON.stringify(row))
      setTimeout(() => setSavedAs(null), 4000)
      load()
    } catch (err) {
      setError((err as CmsError).message)
    } finally {
      setBusy(false)
    }
  }

  const savedLine: Record<SaveMode, string> = {
    live: 'Saved — it’s on the site.',
    staged: 'Saved to your draft. Send it to Review to go live.',
    reverted: 'Back to what’s live — nothing left to review.',
    blocked: '',
  }

  // An edit screen is a FORM, not a list: with the preview frame gone the
  // working column would otherwise stretch a lone textarea across a whole wide
  // monitor. Capped and centred, with the rail still beside it — rather than a
  // capped column and a rail marooned across a gutter.
  return (
    <div className="mx-auto max-w-[88rem] pb-16">
      <Link
        to={`/admin/${slug}`}
        className="inline-flex items-center gap-1.5 text-[13px] text-[var(--cms-muted)] transition-colors hover:text-[var(--cms-ink)]"
      >
        <ArrowLeft size={14} /> {page.title}
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">{meta.label}</h1>
            {meta.sealed && <Chip>Fixed layout</Chip>}
            {!row.visible && <Chip tone="hidden">Hidden</Chip>}
            {row.visible && !renders && <Chip tone="warn">Not appearing</Chip>}
            {mine && change!.status === 'draft' && <Chip tone="hidden">Draft</Chip>}
            {inReview && <Chip tone="info">In review</Chip>}
            {mine && change!.status === 'rejected' && <Chip tone="warn">Sent back</Chip>}
          </div>
          <p className="mt-0.5 max-w-2xl text-[13px] leading-relaxed text-[var(--cms-muted)]">
            {meta.description}
          </p>
        </div>
      </div>

      {lockedByOther && (
        <div className="mt-4">
          <Notice tone="warn">
            {change!.authorName} has an unapproved change on this block, so it’s locked to them for
            now. It unlocks when that change is approved, sent back or discarded in Review.
          </Notice>
        </div>
      )}

      {inReview && (
        <div className="mt-4">
          <Notice tone="info">
            This block’s change is in Review. Withdraw it below to keep editing.
          </Notice>
        </div>
      )}

      {mine && change!.status === 'rejected' && change!.rejection && (
        <div className="mt-4">
          <Notice tone="warn">
            Sent back by {change!.rejection.byName}: “{change!.rejection.reason}” — edit and save,
            and it becomes a fresh draft against the current page.
          </Notice>
        </div>
      )}

      {mine && change!.status === 'draft' && (
        <div className="mt-4">
          <Notice tone="info">
            You’re editing a draft — the live site keeps its current words until this is approved in
            Review.
          </Notice>
        </div>
      )}

      {row.visible && !renders && (
        <div className="mt-4">
          <Notice tone="error">
            This block is switched on but isn’t appearing on the site, because something it needs is
            missing or empty. Fill in every field below and save — it will come back on its own.
          </Notice>
        </div>
      )}

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* ------------------------- words and pictures ------------------------- */}
        <div className="min-w-0">
          <div className="mb-1.5">
            <GroupLabel>What it says</GroupLabel>
          </div>
          <Panel className="p-4">
            <fieldset disabled={readOnly} className="disabled:opacity-70">
              <SectionForm
                fields={meta.fields}
                content={row.content}
                onChange={(content) => set({ content })}
                sealed={meta.sealed}
                only="words"
              />
            </fieldset>
          </Panel>
        </div>

        {/* ------------------------------ the rail ------------------------------ */}
        <div className="cms-scroll space-y-4 lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-8.5rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain">
          <Panel className="space-y-2.5 p-3.5">
            <GroupLabel>This block</GroupLabel>
            <div className="flex items-center justify-between text-[13px]">
              <span className="text-[var(--cms-muted)]">Position</span>
              <span className="text-[var(--cms-ink)] tabular-nums">
                {position} of {page.sections.length}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[13px]">
              <span className="text-[var(--cms-muted)]">Reference</span>
              <Mono>{section.id}</Mono>
            </div>
          </Panel>

          {canEdit && (
            <Panel className="space-y-1.5 p-3.5">
              <GroupLabel>On the page</GroupLabel>
              <Toggle
                checked={row.visible}
                disabled={readOnly}
                onChange={(visible) => set({ visible })}
                onLabel="Showing"
                offLabel="Hidden"
              />
              <p className="text-[12px] leading-relaxed text-[var(--cms-faint)]">
                Saved with the rest of the block — hiding keeps every word.
              </p>
            </Panel>
          )}

          {canEdit && (
            <Panel className="space-y-2 p-3.5">
              <GroupLabel>Background</GroupLabel>
              <div className="flex flex-wrap gap-1.5">
                {[undefined, ...SECTION_SURFACES].map((s) => {
                  const active = row.background === s || (!row.background && s === undefined)
                  return (
                    <button
                      key={s ?? 'default'}
                      type="button"
                      disabled={readOnly}
                      onClick={() => set({ background: s })}
                      className={`rounded-[var(--cms-radius)] border px-2.5 py-1.5 text-[12px] transition-colors ${
                        active
                          ? 'border-[var(--cms-accent)] bg-[var(--cms-accent-soft)] font-medium text-[var(--cms-accent)]'
                          : 'border-[var(--cms-line-strong)] text-[var(--cms-muted)] hover:text-[var(--cms-ink)]'
                      }`}
                    >
                      {s ? SURFACE_LABELS[s] : 'Default'}
                    </button>
                  )
                })}
              </div>
              <p className="text-[12px] leading-relaxed text-[var(--cms-faint)]">
                Painted behind the whole band. Every choice keeps the words readable in both themes.
              </p>
            </Panel>
          )}

          {canEdit && (
            <Panel className="space-y-1.5 p-3.5">
              <GroupLabel>Entrance</GroupLabel>
              <Toggle
                checked={row.reveal !== false}
                disabled={readOnly}
                onChange={(on) => set({ reveal: on ? undefined : false })}
                onLabel="Animated"
                offLabel="Still"
              />
              <p className="text-[12px] leading-relaxed text-[var(--cms-faint)]">
                “Still” shows the block fully drawn, with no scroll-in animation.
              </p>
            </Panel>
          )}

          {hasSettings && (
            <Panel className="space-y-4 p-3.5">
              <GroupLabel>Settings</GroupLabel>
              <fieldset disabled={readOnly} className="disabled:opacity-70">
                <SectionForm
                  fields={meta.fields}
                  content={row.content}
                  onChange={(content) => set({ content })}
                  only="settings"
                />
              </fieldset>
            </Panel>
          )}

          {canEdit && !lockedByOther && (
            <Panel className="p-3.5">
              {confirming ? (
                <div className="space-y-2.5">
                  <p className="text-[13px] leading-relaxed text-[var(--cms-ink)]">
                    Delete this block for good? Hiding it keeps the words in case you want them back.
                    {page.published && section.visible
                      ? ' Because it’s live, the deletion goes to Review first.'
                      : ''}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        setConfirming(false)
                        set({ visible: false })
                      }}
                    >
                      Hide it instead
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          const { mode } = await deleteSection(slug, sectionId)
                          if (mode === 'live') navigate(`/admin/${slug}`)
                        })
                      }
                    >
                      Delete for good
                    </Button>
                    <Button variant="quiet" size="sm" onClick={() => setConfirming(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="dangerQuiet" size="sm" onClick={() => setConfirming(true)}>
                  <Trash2 size={13} /> Delete this block
                </Button>
              )}
            </Panel>
          )}
        </div>
      </div>

      {/* the save bar stays reachable from anywhere in a long form */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--cms-line)] bg-[var(--cms-glass)] px-4 py-2.5 backdrop-blur-xl lg:pl-60">
        <div className="mx-auto max-w-[102rem] px-1 sm:px-5">
          <div className="mx-auto flex max-w-[88rem] flex-wrap items-center gap-2.5">
            {canEdit && !readOnly && (
              <Button variant="primary" disabled={busy || !dirty} onClick={save}>
                {busy ? 'Saving…' : 'Save changes'}
              </Button>
            )}

            {mine && change!.status !== 'submitted' && !dirty && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => run(() => submitChange(change!.target))}
              >
                <Send size={13} /> Send to Review
              </Button>
            )}

            {inReview && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => run(() => withdrawChange(change!.target))}
              >
                <Undo2 size={13} /> Withdraw from Review
              </Button>
            )}

            <PreviewDialog
              type={type}
              content={row.content}
              background={row.background}
              reveal={row.reveal}
            />

            {/* the band in its real company — the one thing a frame cannot show */}
            {page.published && (
              <a href={liveHref} target="_blank" rel="noreferrer" title="Open this band on the site">
                <Button variant="quiet">
                  <ExternalLink size={13} /> View the page
                </Button>
              </a>
            )}

            <Link to={`/admin/${slug}`}>
              <Button variant="quiet">Back to the page</Button>
            </Link>

            <span aria-live="polite" className="text-[12px]">
              {dirty ? (
                <span className="text-[var(--cms-warn)]">Unsaved changes</span>
              ) : savedAs && savedAs !== 'blocked' ? (
                <span className="text-[var(--cms-ok)]">{savedLine[savedAs]}</span>
              ) : null}
              </span>
          </div>
        </div>
      </div>
    </div>
  )
}
