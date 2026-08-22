/**
 * The audit log's screen. The queue answers "what is waiting"; this answers
 * "what happened" — approving deletes the queue record, so this is the only
 * memory. Sign-ins live in their own tab: arriving and leaving is not an
 * edit, and a log where every approval sits three rows below somebody's
 * morning sign-in is a log nobody scrolls.
 */

import { useCallback, useEffect, useState } from 'react'
import { getActivity, type CmsError } from '@cms/api'
import type { ActivityEvent, ActivityKind } from '@cms/types'
import { Button, Chip, Empty, Notice, Panel } from '@cms/ui/chrome'

const KIND_LABELS: Record<ActivityKind, string> = {
  content: 'Content',
  review: 'Review',
  people: 'People',
  session: 'Sign-ins',
}

/** The verbs, in an editor's words. */
const ACTION_LINES: Record<string, string> = {
  content_live: 'put a change straight on the site',
  content_queued: 'saved a change to their draft',
  content_reverted: 'brought a draft back to what’s live',
  content_blocked: 'was stopped by somebody else’s lock',
  section_added: 'added a block',
  page_created: 'created a page',
  page_deleted: 'deleted a page',
  media_uploaded: 'sent a picture or video',
  change_submitted: 'sent a change to Review',
  change_withdrawn: 'withdrew a change from Review',
  change_approved: 'approved a change',
  change_rejected: 'sent a change back',
  change_discarded: 'discarded a change',
  user_added: 'added an account',
  user_roles_changed: 'changed an account’s roles',
  user_deactivated: 'switched an account off',
  user_reactivated: 'switched an account back on',
  user_password_reset: 'reset a password',
  signed_in: 'signed in',
  signed_out: 'signed out',
  sign_in_failed: 'failed to sign in',
}

const TONES: Record<ActivityKind, 'neutral' | 'live' | 'info' | 'warn'> = {
  content: 'live',
  review: 'info',
  people: 'neutral',
  session: 'neutral',
}

function EventRow({ event }: { event: ActivityEvent }) {
  const line = ACTION_LINES[event.action] ?? event.action.replace(/_/g, ' ')
  const failed = event.action === 'sign_in_failed'
  return (
    <div className="flex items-baseline gap-3 border-b border-[var(--cms-line)] px-3 py-2 text-[13px] last:border-0">
      <span className="w-14 shrink-0 font-[family-name:var(--cms-mono)] text-[11px] text-[var(--cms-faint)] tabular-nums">
        {new Date(event.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`font-medium ${failed ? 'text-[var(--cms-danger)]' : 'text-[var(--cms-ink)]'}`}>
          {event.actorName}
        </span>{' '}
        <span className="text-[var(--cms-muted)]">{line}</span>
        {event.label && <span className="text-[var(--cms-ink)]"> — {event.label}</span>}
        {event.detail && <span className="text-[var(--cms-faint)]"> ({event.detail})</span>}
      </span>
      <Chip tone={TONES[event.kind]}>{KIND_LABELS[event.kind]}</Chip>
    </div>
  )
}

export default function ActivityScreen() {
  const [tab, setTab] = useState<'work' | 'session'>('work')
  const [events, setEvents] = useState<ActivityEvent[] | null>(null)
  const [nextDay, setNextDay] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const kindsFor = (t: 'work' | 'session'): ActivityKind[] =>
    t === 'session' ? ['session'] : ['content', 'review', 'people']

  const load = useCallback((t: 'work' | 'session') => {
    getActivity({ kinds: kindsFor(t) }).then(
      (r) => {
        setEvents(r.events)
        setNextDay(r.nextDay)
      },
      (err: Error) => setError(err.message),
    )
  }, [])

  useEffect(() => load(tab), [load, tab])

  async function more() {
    if (!nextDay) return
    setBusy(true)
    try {
      const r = await getActivity({ kinds: kindsFor(tab), before: nextDay })
      setEvents((prev) => [...(prev ?? []), ...r.events])
      setNextDay(r.nextDay)
    } catch (err) {
      setError((err as CmsError).message)
    } finally {
      setBusy(false)
    }
  }

  // group by day so the feed reads as a diary
  const byDay = new Map<string, ActivityEvent[]>()
  for (const event of events ?? []) {
    const day = event.at.slice(0, 10)
    if (!byDay.has(day)) byDay.set(day, [])
    byDay.get(day)!.push(event)
  }

  return (
    <div>
      <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">Activity</h1>
      <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[var(--cms-muted)]">
        What happened, with a name on every line. Nothing here can be edited or deleted — an audit
        trail you can edit is a diary.
      </p>

      <div className="mt-4 flex gap-1">
        {(['work', 'session'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => {
              setEvents(null)
              setTab(t)
            }}
            className={`rounded-[var(--cms-radius)] px-3 py-1.5 text-[13px] transition-colors ${
              tab === t
                ? 'bg-[var(--cms-accent-soft)] font-medium text-[var(--cms-accent)]'
                : 'text-[var(--cms-muted)] hover:bg-[var(--cms-sunken)] hover:text-[var(--cms-ink)]'
            }`}
          >
            {t === 'work' ? 'The work' : 'Sign-ins'}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {events && events.length === 0 && (
        <div className="mt-5">
          <Empty
            title="Nothing recorded yet"
            body={
              tab === 'session'
                ? 'Sign-ins and sign-outs will appear here.'
                : 'Edits, reviews and account changes will appear here as they happen.'
            }
          />
        </div>
      )}

      <div className="mt-5 space-y-5">
        {[...byDay.entries()].map(([day, dayEvents]) => (
          <div key={day}>
            <p className="mb-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--cms-faint)] uppercase">
              {new Date(`${day}T12:00:00`).toLocaleDateString([], {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
            <Panel className="overflow-hidden">
              {dayEvents.map((event, i) => (
                <EventRow key={`${event.at}-${i}`} event={event} />
              ))}
            </Panel>
          </div>
        ))}
      </div>

      {nextDay && (
        <div className="mt-4">
          <Button variant="secondary" disabled={busy} onClick={more}>
            {busy ? 'Looking…' : 'Earlier days'}
          </Button>
        </div>
      )}
    </div>
  )
}
