/**
 * Your own account. Name, username and roles are read-only facts naming who
 * to ask — a name its holder could rewrite makes their own audit history
 * unreadable. What you can change here touches nobody else.
 */

import { useState } from 'react'
import { changeOwnPassword, type CmsError } from '@cms/api'
import { ROLE_LABELS } from '@cms/roles'
import { Button, Chip, Field, GroupLabel, Input, Mono, Notice, Panel } from '@cms/ui/chrome'
import { useSession } from '@cms/ui/session'

export default function ProfileScreen() {
  const me = useSession()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  if (!me) return null
  const isOwner = me.id === 'owner'

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">Profile</h1>
      <p className="mt-1 text-[13px] leading-relaxed text-[var(--cms-muted)]">
        Your account, as everyone else sees it. Names and roles are changed in People — a name you
        could rewrite would make your own history unreadable.
      </p>

      <Panel className="mt-5 space-y-2.5 p-4">
        <GroupLabel>Who you are</GroupLabel>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[var(--cms-muted)]">Name</span>
          <span className="text-[var(--cms-ink)]">{me.name}</span>
        </div>
        <div className="flex items-center justify-between text-[13px]">
          <span className="text-[var(--cms-muted)]">Signs in as</span>
          <Mono>{me.username}</Mono>
        </div>
        <div className="flex items-start justify-between gap-3 text-[13px]">
          <span className="text-[var(--cms-muted)]">Roles</span>
          <span className="flex flex-wrap justify-end gap-1">
            {me.roles.map((role) => (
              <Chip key={role} tone="info">
                {ROLE_LABELS[role]}
              </Chip>
            ))}
          </span>
        </div>
      </Panel>

      <Panel className="mt-4 space-y-4 p-4">
        <GroupLabel>Password</GroupLabel>
        {isOwner ? (
          <p className="text-[13px] leading-relaxed text-[var(--cms-muted)]">
            The owner password lives in{' '}
            <span className="font-[family-name:var(--cms-mono)]">.env.local</span> (
            <span className="font-[family-name:var(--cms-mono)]">ADMIN_PASSWORD</span>) — change it
            there and restart the dev server. Changing it signs everyone out.
          </p>
        ) : (
          <>
            <Field label="Current password">
              <Input
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
              />
            </Field>
            <Field label="New password" hint="At least 10 characters. Length beats symbols.">
              <Input
                type="password"
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
              />
            </Field>
            <Field label="New password, again">
              <Input
                type="password"
                autoComplete="new-password"
                value={again}
                onChange={(e) => setAgain(e.target.value)}
              />
            </Field>
            {next && again && next !== again && (
              <p className="text-[12px] text-[var(--cms-danger)]">Those two don’t match yet.</p>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            {done && <Notice tone="ok">Changed. Your other sessions are signed out.</Notice>}
            <Button
              variant="primary"
              disabled={busy || !current || next.length < 10 || next !== again}
              onClick={async () => {
                setBusy(true)
                setError(null)
                setDone(false)
                try {
                  await changeOwnPassword(current, next)
                  setCurrent('')
                  setNext('')
                  setAgain('')
                  setDone(true)
                } catch (err) {
                  setError((err as CmsError).message)
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy ? 'Changing…' : 'Change password'}
            </Button>
          </>
        )}
      </Panel>
    </div>
  )
}
