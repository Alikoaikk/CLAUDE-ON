/**
 * One edit screen for a site-wide block — the nav and the footer. The same
 * schema-driven form as any section; only where the save goes differs.
 * Because these render on every page, editing them while visible is always a
 * public change — it stages as a draft and goes through Review.
 *
 * The nav shows no live preview on purpose: it floats over whatever page it
 * is on, and previewed alone it is a strip of links over an empty box.
 */

import { useCallback, useEffect, useState } from 'react'
import { Send, Undo2 } from 'lucide-react'
import type { SectionType, StoredShared } from '@shared/content'
import { submitChange, withdrawChange, type CmsError, type SaveMode } from '@cms/api'
import { parseContent } from '@cms/content'
import { SECTION_FIELDS, isSetting } from '@cms/fields'
import type { PendingChange, SharedEnvelope, SharedValue } from '@cms/types'
import { Button, Chip, GroupLabel, Notice, Panel, Toggle } from '@cms/ui/chrome'
import { useSession } from '@cms/ui/session'
import SectionForm from '@cms/ui/SectionForm'
import PreviewDialog from '@cms/ui/PreviewDialog'

type Content = Record<string, unknown>

export default function SharedBlockEditor({
  type,
  title,
  lead,
  notAppearing,
  preview,
  load: loadBlock,
  save: saveBlock,
  setVisible: saveVisible,
}: {
  type: SectionType
  title: string
  lead: React.ReactNode
  /** the sentence shown when the block is on but fails validation */
  notAppearing: string
  /** does this block have a preview worth opening? (the nav has none) */
  preview?: boolean
  load: () => Promise<SharedEnvelope>
  save: (content: unknown) => Promise<{ mode: SaveMode }>
  setVisible: (visible: boolean) => Promise<{ mode: SaveMode }>
}) {
  const me = useSession()
  const meta = SECTION_FIELDS[type]
  const [block, setBlock] = useState<StoredShared | null>(null)
  const [change, setChange] = useState<PendingChange | null>(null)
  const [content, setContent] = useState<Content | null>(null)
  const [visible, setVisibleState] = useState(true)
  const [initial, setInitial] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [savedAs, setSavedAs] = useState<SaveMode | null>(null)

  const canEdit = me?.capabilities.includes('edit_content') ?? false

  const load = useCallback(
    (fresh = false) => {
      loadBlock().then(
        ({ block: b, change: c }) => {
          setBlock(b)
          setChange(c)
          if (b && (fresh || content === null)) {
            // your working copy: your own unapproved version when you have one
            const mine = c && c.authorId === me?.id && c.after
            const value = mine ? (c!.after as SharedValue) : { visible: b.visible, content: b.content }
            setContent((value.content ?? {}) as Content)
            setVisibleState(Boolean(value.visible))
            setInitial(JSON.stringify(value.content ?? {}))
          }
        },
        (err: Error) => setError(err.message),
      )
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loadBlock, me?.id],
  )

  useEffect(load, [load])

  if (error && !block) return <Notice tone="error">{error}</Notice>
  if (!block || content === null) {
    return <p className="text-[13px] text-[var(--cms-muted)]">Opening…</p>
  }

  const renders = parseContent(type, content) !== null
  const hasSettings = meta.fields.some(isSetting)
  const dirty = initial !== null && JSON.stringify(content) !== initial

  const mine = change !== null && change.authorId === me?.id
  const lockedByOther = change !== null && !mine
  const inReview = mine && change!.status === 'submitted'
  const readOnly = !canEdit || lockedByOther || inReview

  async function run(job: () => Promise<unknown>) {
    setBusy(true)
    setError(null)
    try {
      await job()
      load(true)
    } catch (err) {
      setError((err as CmsError).message)
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    setBusy(true)
    setError(null)
    try {
      const { mode } = await saveBlock(content)
      setSavedAs(mode)
      setInitial(JSON.stringify(content))
      setTimeout(() => setSavedAs(null), 4000)
      load()
    } catch (err) {
      setError((err as CmsError).message)
    } finally {
      setBusy(false)
    }
  }

  const savedLine: Record<SaveMode, string> = {
    live: 'Saved — it’s on every page.',
    staged: 'Saved to your draft. Send it to Review to go live.',
    reverted: 'Back to what’s live.',
    blocked: '',
  }

  // a form, capped and centred — the same measure the section editor uses
  return (
    <div className="mx-auto max-w-[88rem] pb-16">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[19px] font-semibold text-[var(--cms-ink)]">{title}</h1>
            <Chip>Site-wide</Chip>
            {!visible && <Chip tone="hidden">Hidden</Chip>}
            {visible && !renders && <Chip tone="warn">Not appearing</Chip>}
            {mine && change!.status === 'draft' && <Chip tone="hidden">Draft</Chip>}
            {inReview && <Chip tone="info">In review</Chip>}
            {mine && change!.status === 'rejected' && <Chip tone="warn">Sent back</Chip>}
          </div>
          <p className="mt-0.5 max-w-2xl text-[13px] leading-relaxed text-[var(--cms-muted)]">{lead}</p>
        </div>

        {canEdit && (
          <Toggle
            checked={visible}
            disabled={busy || lockedByOther || inReview}
            onChange={(next) => run(() => saveVisible(next))}
            onLabel="Showing"
            offLabel="Hidden"
          />
        )}
      </div>

      {lockedByOther && (
        <div className="mt-4">
          <Notice tone="warn">
            {change!.authorName} has an unapproved change on this, so it’s locked to them for now.
          </Notice>
        </div>
      )}

      {mine && change!.status === 'rejected' && change!.rejection && (
        <div className="mt-4">
          <Notice tone="warn">
            Sent back by {change!.rejection.byName}: “{change!.rejection.reason}”.
          </Notice>
        </div>
      )}

      {mine && change!.status === 'draft' && (
        <div className="mt-4">
          <Notice tone="info">
            You’re editing a draft — every page keeps its current version until this is approved.
          </Notice>
        </div>
      )}

      {visible && !renders && (
        <div className="mt-4">
          <Notice tone="error">{notAppearing}</Notice>
        </div>
      )}

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          {/* One preview, in the save bar — see SectionEditor's note. */}
          <div className="mb-1.5">
            <GroupLabel>What it says</GroupLabel>
          </div>
          <Panel className="p-4">
            <fieldset disabled={readOnly} className="disabled:opacity-70">
              <SectionForm fields={meta.fields} content={content} onChange={setContent} only="words" />
            </fieldset>
          </Panel>
        </div>

        {hasSettings && (
          <div className="cms-scroll lg:sticky lg:top-[4.5rem] lg:max-h-[calc(100vh-8.5rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain">
            <Panel className="space-y-4 p-3.5">
              <GroupLabel>Settings</GroupLabel>
              <fieldset disabled={readOnly} className="disabled:opacity-70">
                <SectionForm fields={meta.fields} content={content} onChange={setContent} only="settings" />
              </fieldset>
            </Panel>
          </div>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--cms-line)] bg-[var(--cms-panel)] px-4 py-2.5 lg:pl-60">
        <div className="mx-auto max-w-[102rem] px-1 sm:px-5">
          <div className="mx-auto flex max-w-[88rem] flex-wrap items-center gap-2.5">
            {canEdit && !readOnly && (
              <Button variant="primary" disabled={busy || !dirty} onClick={save}>
                {busy ? 'Saving…' : 'Save changes'}
              </Button>
            )}
            {mine && change!.status !== 'submitted' && !dirty && (
              <Button variant="secondary" disabled={busy} onClick={() => run(() => submitChange(change!.target))}>
                <Send size={13} /> Send to Review
              </Button>
            )}
            {inReview && (
              <Button variant="secondary" disabled={busy} onClick={() => run(() => withdrawChange(change!.target))}>
                <Undo2 size={13} /> Withdraw from Review
              </Button>
            )}
            {preview && <PreviewDialog type={type} content={content} />}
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
