/**
 * Accounts. Real people with real names — every pending change and audit line
 * carries one, which is why accounts are deactivated, never deleted: deleting
 * frees the username for reuse and makes the log's names ambiguous forever.
 *
 * The built-in owner account lives in the environment, not the file — shown
 * here as a fact, not an editable row.
 */

import { useCallback, useEffect, useState } from 'react'
import { KeyRound, Plus, UserRound } from 'lucide-react'
import {
  addPerson,
  listPeople,
  resetPersonPassword,
  setPersonActive,
  setPersonRoles,
  type CmsError,
} from '@cms/api'
import { ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS, type Role } from '@cms/roles'
import type { PersonSummary } from '@cms/types'
import { Button, Chip, Field, GroupLabel, Input, Notice, Panel } from '@cms/ui/chrome'
import { useSession } from '@cms/ui/session'

function RolePicker({
  value,
  onChange,
  disabled,
}: {
  value: Role[]
  onChange: (roles: Role[]) => void
  disabled?: boolean
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {ROLES.map((role) => {
        const active = value.includes(role)
        return (
          <button
            key={role}
            type="button"
            disabled={disabled}
            title={ROLE_DESCRIPTIONS[role]}
            onClick={() =>
              onChange(active ? value.filter((r) => r !== role) : [...value, role])
            }
            className={`rounded-full border px-2.5 py-1 text-[12px] transition-colors disabled:opacity-50 ${
              active
                ? 'border-[var(--cms-accent)] bg-[var(--cms-accent-soft)] font-medium text-[var(--cms-accent)]'
                : 'border-[var(--cms-line-strong)] text-[var(--cms-muted)] hover:text-[var(--cms-ink)]'
            }`}
          >
            {ROLE_LABELS[role]}
          </button>
        )
      })}
    </div>
  )
}

function PersonRow({ person, onChanged }: { person: PersonSummary; onChanged: () => void }) {
  const me = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [roles, setRoles] = useState<Role[]>(person.roles)
  const [resetting, setResetting] = useState(false)
  const [newPassword, setNewPassword] = useState('')

  const rolesDirty = JSON.stringify(roles) !== JSON.stringify(person.roles)
  const isMe = person.id === me?.id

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
    <Panel className={`p-4 ${person.active ? '' : 'opacity-70'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 text-[14px] font-medium text-[var(--cms-ink)]">
            {person.name}
            {isMe && <Chip tone="info">You</Chip>}
            {!person.active && <Chip tone="hidden">Switched off</Chip>}
          </p>
          <p className="mt-0.5 font-[family-name:var(--cms-mono)] text-[12px] text-[var(--cms-faint)]">
            {person.username}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="quiet" size="sm" disabled={busy} onClick={() => setResetting((v) => !v)}>
            <KeyRound size={13} /> Reset password
          </Button>
          <Button
            variant={person.active ? 'dangerQuiet' : 'secondary'}
            size="sm"
            disabled={busy || isMe}
            title={isMe ? 'You can’t switch off your own account.' : undefined}
            onClick={() => run(() => setPersonActive(person.id, !person.active))}
          >
            {person.active ? 'Switch off' : 'Switch back on'}
          </Button>
        </div>
      </div>

      <div className="mt-3">
        <RolePicker value={roles} onChange={setRoles} disabled={busy} />
        {rolesDirty && (
          <div className="mt-2 flex items-center gap-2">
            <Button
              variant="primary"
              size="sm"
              disabled={busy || roles.length === 0}
              onClick={() => run(() => setPersonRoles(person.id, roles))}
            >
              Save roles
            </Button>
            <Button variant="quiet" size="sm" onClick={() => setRoles(person.roles)}>
              Cancel
            </Button>
            {roles.length === 0 && (
              <span className="text-[12px] text-[var(--cms-danger)]">
                At least one role — an account with none can reach nothing.
              </span>
            )}
          </div>
        )}
      </div>

      {resetting && (
        <div className="mt-3 flex flex-wrap items-end gap-2 rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)] p-3">
          <Field label="New password" hint="At least 10 characters. They should change it after.">
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-56"
            />
          </Field>
          <Button
            variant="primary"
            size="sm"
            disabled={busy || newPassword.length < 10}
            onClick={() =>
              run(async () => {
                await resetPersonPassword(person.id, newPassword)
                setNewPassword('')
                setResetting(false)
              })
            }
          >
            Set it
          </Button>
        </div>
      )}

      {error && (
        <div className="mt-2.5">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
    </Panel>
  )
}

export default function PeopleScreen() {
  const [people, setPeople] = useState<PersonSummary[] | null>(null)
  const [owner, setOwner] = useState<{ username: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState({ username: '', name: '', password: '', roles: [] as Role[] })

  const load = useCallback(() => {
    listPeople().then(
      (r) => {
        setPeople(r.people)
        setOwner(r.owner)
      },
      (err: Error) => setError(err.message),
    )
  }, [])

  useEffect(load, [load])

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.01em] text-[var(--cms-ink)]">People</h1>
          <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-[var(--cms-muted)]">
            Who can open this editor, and what each account may do. Accounts are switched off, never
            deleted — the audit log keeps their name.
          </p>
        </div>
        <Button variant="primary" onClick={() => setAdding((v) => !v)}>
          <Plus size={14} /> Add a person
        </Button>
      </div>

      {error && (
        <div className="mt-4">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {adding && (
        <Panel className="mt-5 space-y-4 p-4">
          <GroupLabel>New account</GroupLabel>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Display name" hint="How they appear in Review and the log.">
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </Field>
            <Field label="Username" hint="What they sign in with.">
              <Input
                value={draft.username}
                onChange={(e) => setDraft({ ...draft, username: e.target.value })}
              />
            </Field>
            <Field label="Password" hint="At least 10 characters.">
              <Input
                type="password"
                value={draft.password}
                onChange={(e) => setDraft({ ...draft, password: e.target.value })}
              />
            </Field>
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-[var(--cms-ink)]">Roles</p>
            <RolePicker value={draft.roles} onChange={(roles) => setDraft({ ...draft, roles })} />
          </div>
          <Button
            variant="primary"
            disabled={
              busy ||
              !draft.name.trim() ||
              !draft.username.trim() ||
              draft.password.length < 10 ||
              draft.roles.length === 0
            }
            onClick={async () => {
              setBusy(true)
              setError(null)
              try {
                await addPerson(draft)
                setDraft({ username: '', name: '', password: '', roles: [] })
                setAdding(false)
                load()
              } catch (err) {
                setError((err as CmsError).message)
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Adding…' : 'Add the account'}
          </Button>
        </Panel>
      )}

      <div className="mt-5 space-y-3">
        {owner && (
          <Panel className="flex items-center gap-3 p-4">
            <UserRound size={16} className="text-[var(--cms-faint)]" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[14px] font-medium text-[var(--cms-ink)]">
                Site owner <Chip tone="info">Built in</Chip> <Chip tone="live">Super User</Chip>
              </p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--cms-muted)]">
                Signs in as{' '}
                <span className="font-[family-name:var(--cms-mono)]">{owner.username}</span> with the
                password in <span className="font-[family-name:var(--cms-mono)]">.env.local</span>.
                It exists so a fresh deployment can always be got into; its first job is to add real
                accounts here.
              </p>
            </div>
          </Panel>
        )}

        {people?.map((person) => <PersonRow key={person.id} person={person} onChanged={load} />)}

        {people && people.length === 0 && (
          <p className="text-[13px] text-[var(--cms-muted)]">
            No accounts yet — everyone is using the owner sign-in. Add people so Review and the
            activity log can say who did what.
          </p>
        )}
      </div>

      <div className="mt-6 grid gap-2 sm:grid-cols-2">
        {ROLES.map((role) => (
          <p key={role} className="text-[12px] leading-relaxed text-[var(--cms-faint)]">
            <span className="font-medium text-[var(--cms-muted)]">{ROLE_LABELS[role]}</span> —{' '}
            {ROLE_DESCRIPTIONS[role]}
          </p>
        ))}
      </div>
    </div>
  )
}
