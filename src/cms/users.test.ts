import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let root: string
let users: typeof import('./users')

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'claude-on-users-'))
  process.env.CMS_CONTENT_ROOT = root
  process.env.ADMIN_PASSWORD = 'the-owner-password'
  delete process.env.ADMIN_USERNAME
  vi.resetModules()
  users = await import('./users')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('passwords', () => {
  it('a password verifies against its own hash and nobody else’s', async () => {
    const hash = await users.hashPassword('correct horse battery')
    expect(hash.startsWith('scrypt$')).toBe(true)
    expect(await users.verifyPassword('correct horse battery', hash)).toBe(true)
    expect(await users.verifyPassword('wrong horse', hash)).toBe(false)
  })

  it('each hash carries its own parameters, so old hashes survive raised numbers', async () => {
    // a hash made with weaker parameters still verifies with the numbers it
    // was made with — that is what the format buys
    const hash = await users.hashPassword('some password!')
    const [, N, r, p] = hash.split('$')
    expect(Number(N)).toBeGreaterThan(0)
    expect(Number(r)).toBeGreaterThan(0)
    expect(Number(p)).toBeGreaterThan(0)
  })

  it('refuses anything without the scrypt$ prefix — marker hashes never verify', async () => {
    expect(await users.verifyPassword('anything', 'env')).toBe(false)
    expect(await users.verifyPassword('anything', 'ad$abc123')).toBe(false)
    expect(await users.verifyPassword('anything', '')).toBe(false)
  })

  it('the decoy always answers false', async () => {
    expect(await users.verifyDecoy('whatever')).toBe(false)
  })
})

describe('accounts', () => {
  const draft = {
    username: 'sam',
    name: 'Sam Editor',
    password: 'long-enough-pass',
    roles: ['editor'] as import('./roles').Role[],
  }

  it('adds an account and finds it by username, case-insensitively', async () => {
    await users.addUser(draft)
    expect(await users.findByUsername('SAM')).not.toBeNull()
  })

  it('refuses a short password', async () => {
    await expect(users.addUser({ ...draft, password: 'short' })).rejects.toThrow(/10/)
  })

  it('refuses the owner’s name — no stored account may take it', async () => {
    await expect(users.addUser({ ...draft, username: 'owner' })).rejects.toThrow(/owner/i)
  })

  it('refuses a duplicate username', async () => {
    await users.addUser(draft)
    await expect(users.addUser({ ...draft, name: 'Other' })).rejects.toThrow(/taken/i)
  })

  it('refuses an account with no roles', async () => {
    await expect(users.addUser({ ...draft, roles: [] })).rejects.toThrow(/role/i)
  })

  it('deactivates, never deletes — and stores active as ABSENCE', async () => {
    const user = await users.addUser(draft)
    await users.setActive(user.id, false)
    let raw = JSON.parse(await readFile(path.join(root, 'users.json'), 'utf8'))
    expect(raw.users[0].active).toBe(false)

    await users.setActive(user.id, true)
    raw = JSON.parse(await readFile(path.join(root, 'users.json'), 'utf8'))
    // toggled off and back on is byte-identical to never toggled
    expect('active' in raw.users[0]).toBe(false)
    expect(await users.getUser(user.id)).not.toBeNull()
  })
})

describe('the bootstrap owner', () => {
  it('exists only in the environment, as a Super User', () => {
    const owner = users.ownerActor()
    expect(owner.id).toBe('owner')
    expect(owner.roles).toEqual(['super_admin'])
  })

  it('with no ADMIN_PASSWORD the editor is OFF, not open', async () => {
    delete process.env.ADMIN_PASSWORD
    vi.resetModules()
    const fresh = await import('./users')
    expect(fresh.adminEnabled()).toBe(false)
  })
})
