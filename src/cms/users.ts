/**
 * Accounts. `content/users.json` holds password hashes and is GITIGNORED — a
 * fresh clone has no accounts at all, which is why the bootstrap owner (§8.2)
 * lives in the environment instead: with `ADMIN_PASSWORD` set there is always
 * one Super User to get in with, and with it unset the editor is OFF, not
 * open.
 *
 * Passwords: `scrypt` from node:crypto, hash format
 * `scrypt$N$r$p$salt$key` (all base64url) — each hash carries its own
 * parameters, so raising them later invalidates nobody; an old hash still
 * verifies with the numbers it was made with. Comparison is constant-time,
 * and a decoy hash is verified when the username does not exist, so a missing
 * account and a wrong password take the same time.
 *
 * Accounts are deactivated, never deleted: deleting frees the username for
 * reuse and makes the audit log's names ambiguous forever. `active` is stored
 * as absence — only `false` is written.
 */

import { randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import type { ScryptOptions } from 'node:crypto'
import path from 'node:path'
import { readJson, serialise, writeJson } from './files'
import { capabilitiesOf, type Actor, type Role, ROLES } from './roles'

const scrypt = (password: string, salt: Buffer, keylen: number, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCb(password, salt, keylen, options, (err, key) => (err ? reject(err) : resolve(key))),
  )

const SCRYPT = { N: 16384, r: 8, p: 1 } // ~16MB, ~50ms
// well above what the numbers need, so they can be raised without this line
const MAXMEM = 64 * 1024 * 1024
const KEY_LENGTH = 64
export const MIN_PASSWORD_LENGTH = 10 // long enough not to be guessed; no character rules

const usersFile = () =>
  path.join(process.env.CMS_CONTENT_ROOT ?? path.join(process.cwd(), 'content'), 'users.json')

export interface StoredUser {
  id: string
  username: string
  name: string
  roles: Role[]
  /** `scrypt$…`, or a non-scrypt marker for accounts that hold no password */
  hash: string
  /** stored as absence: only `false` is ever written */
  active?: boolean
  createdAt: string
}

export class UserError extends Error {}

/* ------------------------------- passwords ------------------------------- */

const b64 = (buf: Buffer) => buf.toString('base64url')

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, KEY_LENGTH, { ...SCRYPT, maxmem: MAXMEM })
  return `scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${b64(salt)}$${b64(key)}`
}

/** Refuses anything without the `scrypt$` prefix — the owner's marker hash and
 *  passwordless rows can never verify. */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const parts = hash.split('$')
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false
  const [, nStr, rStr, pStr, saltB64, keyB64] = parts
  const N = Number(nStr)
  const r = Number(rStr)
  const p = Number(pStr)
  if (![N, r, p].every((n) => Number.isInteger(n) && n > 0)) return false
  try {
    const salt = Buffer.from(saltB64, 'base64url')
    const expected = Buffer.from(keyB64, 'base64url')
    const key = await scrypt(password, salt, expected.length, { N, r, p, maxmem: MAXMEM })
    return key.length === expected.length && timingSafeEqual(key, expected)
  } catch {
    return false
  }
}

/** Burnt once at module load: the hash a sign-in verifies against when the
 *  username does not exist, so both paths take the same time. */
let decoyHash: Promise<string> | null = null
export function verifyDecoy(password: string): Promise<boolean> {
  decoyHash ??= hashPassword(randomBytes(24).toString('base64url'))
  return decoyHash.then((hash) => verifyPassword(password, hash)).then(() => false)
}

/* ------------------------------ the owner ------------------------------ */

export const OWNER_ID = 'owner'
export const ownerUsername = () => process.env.ADMIN_USERNAME?.trim() || 'owner'
export const adminEnabled = () => Boolean(process.env.ADMIN_PASSWORD)

/** The bootstrap Super User, synthesized from the environment. */
export function ownerActor(): Actor {
  return { id: OWNER_ID, username: ownerUsername(), name: 'Site owner', roles: ['super_admin'] }
}

/* -------------------------------- accounts -------------------------------- */

async function readUsers(): Promise<StoredUser[]> {
  const doc = await readJson<{ users: StoredUser[] }>(usersFile())
  return Array.isArray(doc?.users) ? doc.users : []
}

const writeUsers = (users: StoredUser[]) => writeJson(usersFile(), { users })

export const listUsers = () => readUsers()

export async function getUser(id: string): Promise<StoredUser | null> {
  if (!id) return null
  return (await readUsers()).find((u) => u.id === id) ?? null
}

export async function findByUsername(username: string): Promise<StoredUser | null> {
  const wanted = username.trim().toLowerCase()
  return (await readUsers()).find((u) => u.username.toLowerCase() === wanted) ?? null
}

export const isActive = (user: StoredUser): boolean => user.active !== false

export function actorOf(user: StoredUser): Actor {
  return { id: user.id, username: user.username, name: user.name, roles: user.roles }
}

const validRoles = (roles: unknown): Role[] =>
  Array.isArray(roles) ? roles.filter((r): r is Role => ROLES.includes(r as Role)) : []

export async function addUser(input: {
  username: string
  name: string
  password: string
  roles: Role[]
}): Promise<StoredUser> {
  const username = input.username.trim()
  const name = input.name.trim()
  const roles = validRoles(input.roles)

  if (!/^[a-z0-9][a-z0-9._-]{1,30}$/i.test(username)) {
    throw new UserError('A username is 2–31 letters, digits, dots, dashes or underscores.')
  }
  if (username.toLowerCase() === ownerUsername().toLowerCase() || username === OWNER_ID) {
    throw new UserError('That name belongs to the built-in owner account.')
  }
  if (!name) throw new UserError('Give the person a display name.')
  if (input.password.length < MIN_PASSWORD_LENGTH) {
    throw new UserError(`A password needs at least ${MIN_PASSWORD_LENGTH} characters.`)
  }
  if (roles.length === 0) throw new UserError('Pick at least one role.')

  const hash = await hashPassword(input.password)

  return serialise(async () => {
    const users = await readUsers()
    if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      throw new UserError(`“${username}” is taken.`)
    }
    const user: StoredUser = {
      id: randomUUID(),
      username,
      name,
      roles,
      hash,
      createdAt: new Date().toISOString(),
    }
    users.push(user)
    await writeUsers(users)
    return user
  })
}

function mutateUser(id: string, change: (user: StoredUser) => void): Promise<StoredUser> {
  return serialise(async () => {
    const users = await readUsers()
    const user = users.find((u) => u.id === id)
    if (!user) throw new UserError('No such account.')
    change(user)
    await writeUsers(users)
    return user
  })
}

export function setRoles(id: string, roles: Role[]): Promise<StoredUser> {
  const valid = validRoles(roles)
  if (valid.length === 0) return Promise.reject(new UserError('Pick at least one role.'))
  return mutateUser(id, (user) => {
    user.roles = valid
  })
}

/** Deactivated, never deleted. Stored as absence: only `false` is written. */
export function setActive(id: string, active: boolean): Promise<StoredUser> {
  return mutateUser(id, (user) => {
    if (active) delete user.active
    else user.active = false
  })
}

export async function setPassword(id: string, password: string): Promise<StoredUser> {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new UserError(`A password needs at least ${MIN_PASSWORD_LENGTH} characters.`)
  }
  const hash = await hashPassword(password)
  return mutateUser(id, (user) => {
    user.hash = hash
  })
}

/** For screens: an account plus what its roles amount to. */
export function summarize(user: StoredUser) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    roles: user.roles,
    active: isActive(user),
    capabilities: capabilitiesOf(user.roles),
    createdAt: user.createdAt,
  }
}
