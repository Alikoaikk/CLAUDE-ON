/**
 * The queue. "What needs you" first: a reviewer decides submitted changes,
 * an editor tends their own drafts and sent-back work. Every decision the
 * server takes is re-checked there — these buttons are offers, not the rule.
 *
 * Your own submissions appear to a reviewer greyed out with a reason rather
 * than hidden — hiding them would leave someone wondering where their work
 * went. A stale change is refused with what to do about it.
 */

import { useCallback, useEffect, useState } from 'react'
import { Check, CornerUpLeft, Trash2, Undo2 } from 'lucide-react'
import {
  approveChange,
  discardChange,
  getQueue,
  rejectChange,
  submitChange,
  withdrawChange,
  type CmsError,
} from '@cms/api'
import type { PendingChange, QueueCounts } from '@cms/types'
import { Button, Chip, Empty, GroupLabel, Notice, Panel, Textarea } from '@cms/ui/chrome'
import { DiffTable } from '@cms/ui/queue'
import { useSession } from '@cms/ui/session'

function targetLine(change: PendingChange): string {
  const t = change.target
  if (t.kind === 'section') return `Block on /${t.slug}`
  if (t.kind === 'order') return `Running order of /${t.slug}`
  if (t.kind === 'page') return `Page settings of /${t.slug}`
  return t.name === 'nav' ? 'Site menu' : 'Site footer'
}

function ChangeCard({
  change,
  onChanged,
}: {
  change: PendingChange
  onChanged: () => void
}) {
  const me = useSession()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')

  const mine = change.authorId === me?.id
  const canReview = me?.capabilities.includes('review') ?? false
  const canEdit = me?.capabilities.includes('edit_content') ?? false
  const isSuper = me?.roles.includes('super_admin') ?? false
  // approving your own work is refused for everyone but a Super User
  const mayDecide = canReview && change.status === 'submitted' && (isSuper || !mine)
  const privateDraft = (change as { private?: boolean }).private === true

  const run = async (job: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await job()
      onChanged()
    } catch (err) {
      setError((err as CmsError).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-medium text-[var(--cms-ink)]">
            {change.label}
            {change.status === 'submitted' && <Chip tone="info">In review</Chip>}
            {change.status === 'draft' && <Chip tone="hidden">Draft</Chip>}
            {change.status === 'rejected' && <Chip tone="warn">Sent back</Chip>}
          </p>
          <p className="mt-0.5 text-[12px] text-[var(--cms-faint)]">
            {targetLine(change)} · by {mine ? 'you' : change.authorName} ·{' '}
            {new Date(change.updatedAt).toLocaleString()}
          </p>
        </div>
      </div>

      {change.rejection && (
        <div className="mt-2.5">
          <Notice tone="warn">
            Sent back by {change.rejection.byName}: “{change.rejection.reason}” — edit it and it
            becomes a draft again.
          </Notice>
        </div>
      )}

      {privateDraft ? (
        <p className="mt-3 text-[12px] text-[var(--cms-faint)] italic">
          A private draft — only {change.authorName} can see what it says. It still locks the thing
          it is about{isSuper ? '; discarding it unlocks that' : ''}.
        </p>
      ) : (
        <div className="mt-3">
          <DiffTable before={change.before} after={change.after} />
        </div>
      )}

      {error && (
        <div className="mt-2.5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--cms-line)] pt-3">
        {change.status === 'submitted' && mayDecide && !rejecting && (
          <>
            <Button
              variant="primary"
              size="sm"
              disabled={busy}
              onClick={() => run(() => approveChange(change.target))}
            >
              <Check size={13} /> Approve — put it live
            </Button>
            <Button variant="secondary" size="sm" disabled={busy} onClick={() => setRejecting(true)}>
              <CornerUpLeft size={13} /> Send back…
            </Button>
          </>
        )}

        {change.status === 'submitted' && canReview && !mayDecide && (
          <span className="text-[12px] text-[var(--cms-faint)] italic">
            Your own submission — another reviewer decides this one.
          </span>
        )}

        {change.status === 'submitted' && mine && canEdit && (
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={() => run(() => withdrawChange(change.target))}
          >
            <Undo2 size={13} /> Withdraw — keep editing
          </Button>
        )}

        {change.status !== 'submitted' && mine && canEdit && (
          <Button
            variant="primary"
            size="sm"
            disabled={busy}
            onClick={() => run(() => submitChange(change.target))}
          >
            Send to Review
          </Button>
        )}

        {(mine || isSuper) && change.status !== 'submitted' && (
          <Button
            variant="dangerQuiet"
            size="sm"
            disabled={busy}
            onClick={() => run(() => discardChange(change.target))}
          >
            <Trash2 size={13} /> Discard
          </Button>
        )}
      </div>

      {rejecting && (
        <div className="mt-3 space-y-2 rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)] p-3">
          <p className="text-[12px] font-medium text-[var(--cms-ink)]">
            Why is it going back? The author reads this.
          </p>
          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
          <div className="flex gap-2">
            <Button
              variant="danger"
              size="sm"
              disabled={busy || !reason.trim()}
              onClick={() =>
                run(async () => {
                  await rejectChange(change.target, reason)
                  setRejecting(false)
                })
              }
            >
              Send it back
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </Panel>
  )
}

export default function ReviewScreen() {
  const me = useSession()
  const [changes, setChanges] = useState<PendingChange[] | null>(null)
  const [counts, setCounts] = useState<QueueCounts | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    getQueue().then(
      (r) => {
        setChanges(r.changes)
        setCounts(r.counts)
      },
      (err: Error) => setError(err.message),
    )
  }, [])

  useEffect(load, [load])

  const canReview = me?.capabilities.includes('review') ?? false
  const submitted = (changes ?? []).filter((c) => c.status === 'submitted')
  const mine = (changes ?? []).filter((c) => c.authorId === me?.id && c.status !== 'submitted')
  const otherDrafts = (changes ?? []).filter(
    (c) => c.authorId !== me?.id && c.status !== 'submitted',
  )

  return (
    <div>
      <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">Review</h1>
      <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[var(--cms-muted)]">
        Changes that would alter what the public can see wait here. Approving puts a change live;
        sending it back returns it to its author with a reason.
        {counts && ` ${counts.submittedTotal} waiting in total.`}
      </p>

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {changes && changes.length === 0 && (
        <div className="mt-5">
          <Empty
            title="Nothing is waiting"
            body="When an edit would change the live site, it appears here for a decision. Right now the site and the editors agree."
          />
        </div>
      )}

      {submitted.length > 0 && (
        <div className="mt-6">
          <GroupLabel>{canReview ? 'Waiting for a decision' : 'In review'}</GroupLabel>
          <div className="mt-2 space-y-3">
            {submitted.map((c) => (
              <ChangeCard key={c.id} change={c} onChanged={load} />
            ))}
          </div>
        </div>
      )}

      {mine.length > 0 && (
        <div className="mt-6">
          <GroupLabel>Your drafts and sent-back work</GroupLabel>
          <div className="mt-2 space-y-3">
            {mine.map((c) => (
              <ChangeCard key={c.id} change={c} onChanged={load} />
            ))}
          </div>
        </div>
      )}

      {otherDrafts.length > 0 && (
        <div className="mt-6">
          <GroupLabel>Other people’s drafts (locks)</GroupLabel>
          <div className="mt-2 space-y-3">
            {otherDrafts.map((c) => (
              <ChangeCard key={c.id} change={c} onChanged={load} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
