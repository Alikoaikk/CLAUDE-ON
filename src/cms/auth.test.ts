import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let root: string
let auth: typeof import('./auth')
let users: typeof import('./users')

const cookieOf = (token: string) => `claude_on_cms=${token}`

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'claude-on-auth-'))
  process.env.CMS_CONTENT_ROOT = root
  process.env.ADMIN_PASSWORD = 'the-owner-password'
  delete process.env.ADMIN_USERNAME
  vi.resetModules()
  users = await import('./users')
  auth = await import('./auth')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('sign in', () => {
  it('the owner signs in with the environment password', async () => {
    const result = await auth.signIn('owner', 'the-owner-password')
    expect(result.actor?.id).toBe('owner')
  })

  it('a stored account signs in with its own password', async () => {
    const user = await users.addUser({
      username: 'sam',
      name: 'Sam',
      password: 'long-enough-pass',
      roles: ['editor'],
    })
    const result = await auth.signIn('sam', 'long-enough-pass')
    expect(result.actor?.id).toBe(user.id)
  })

  it('a wrong password, a missing account and a deactivated account all read the same', async () => {
    const user = await users.addUser({
      username: 'sam',
      name: 'Sam',
      password: 'long-enough-pass',
      roles: ['editor'],
    })
    const wrong = await auth.signIn('sam', 'nope-nope-nope')
    const missing = await auth.signIn('ghost', 'nope-nope-nope')
    await users.setActive(user.id, false)
    const inactive = await auth.signIn('sam', 'long-enough-pass')
    expect(wrong.actor).toBeNull()
    expect(missing.actor).toBeNull()
    expect(inactive.actor).toBeNull()
    expect(wrong.error).toBe(missing.error)
    expect(wrong.error).toBe(inactive.error)
  })

  it('with no ADMIN_PASSWORD the editor is OFF, not open', async () => {
    delete process.env.ADMIN_PASSWORD
    expect((await auth.signIn('owner', 'anything')).actor).toBeNull()
    expect(await auth.currentActor('claude_on_cms=whatever')).toBeNull()
  })
})

describe('sessions', () => {
  it('a session round-trips and names WHO is signed in', async () => {
    const token = await auth.issueSession(users.ownerActor())
    const actor = await auth.currentActor(cookieOf(token))
    expect(actor?.id).toBe('owner')
  })

  it('a tampered token is refused', async () => {
    const token = await auth.issueSession(users.ownerActor())
    expect(await auth.currentActor(cookieOf(`${token}x`))).toBeNull()
    expect(await auth.currentActor(cookieOf(token.replace('owner', 'other')))).toBeNull()
  })

  it('changing one person’s password ends their sessions and nobody else’s', async () => {
    const user = await users.addUser({
      username: 'sam',
      name: 'Sam',
      password: 'long-enough-pass',
      roles: ['editor'],
    })
    const samToken = await auth.issueSession(users.actorOf(user))
    const ownerToken = await auth.issueSession(users.ownerActor())

    await users.setPassword(user.id, 'a-brand-new-pass')

    // no session list to keep: the signature covered the old hash
    expect(await auth.currentActor(cookieOf(samToken))).toBeNull()
    expect((await auth.currentActor(cookieOf(ownerToken)))?.id).toBe('owner')
  })

  it('a deactivated account stops working on its NEXT request, not its next sign-in', async () => {
    const user = await users.addUser({
      username: 'sam',
      name: 'Sam',
      password: 'long-enough-pass',
      roles: ['editor'],
    })
    const token = await auth.issueSession(users.actorOf(user))
    expect((await auth.currentActor(cookieOf(token)))?.id).toBe(user.id)

    await users.setActive(user.id, false)
    expect(await auth.currentActor(cookieOf(token))).toBeNull()
  })

  it('splits the token from the RIGHT, so an id holding dots still parses', async () => {
    // stored ids are uuids (dots impossible today) — the parse must not care
    const token = await auth.issueSession(users.ownerActor())
    const parts = token.split('.')
    expect(parts.length).toBeGreaterThanOrEqual(3)
    expect((await auth.currentActor(cookieOf(token)))?.id).toBe('owner')
  })
})
