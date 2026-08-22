/**
 * Sessions v2: a signed, httpOnly cookie naming **who** is signed in — not
 * merely that somebody is. Identity is load-bearing: every pending change
 * carries an author, and approving your own work is refused.
 *
 *   cookie value: `${userId}.${expiry}.${hmac}`
 *   signing key:  HMAC-SHA256(ADMIN_PASSWORD, "claude-on-cms-session-v2")
 *   signature:    HMAC(key, `${userId}.${expiry}.${userPasswordHash}`)
 *
 * Three properties fall out of that construction, each one line of code:
 *   - changing the owner password invalidates EVERY session (the key derives
 *     from it);
 *   - because the signature covers that account's password hash, changing one
 *     person's password ends their sessions and nobody else's, at the next
 *     request, with no session list to keep;
 *   - `currentActor` re-reads the account on every call, so a deactivated
 *     account stops working on its NEXT REQUEST rather than at its next
 *     sign-in — otherwise a leaver keeps working for the rest of the day.
 *
 * No `ADMIN_PASSWORD` set ⇒ the editor is OFF, not open. First check.
 */

import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Actor } from './roles'
import {
  OWNER_ID,
  adminEnabled,
  actorOf,
  findByUsername,
  getUser,
  isActive,
  ownerActor,
  ownerUsername,
  verifyDecoy,
  verifyPassword,
} from './users'

export const COOKIE_NAME = 'claude_on_cms'
const SESSION_MS = 8 * 60 * 60 * 1000 // 8 hours

/** The owner has no stored hash; this stands in so its sessions sign too. */
const OWNER_HASH_SURROGATE = 'env'

export { adminEnabled }

const signingKey = (): Buffer =>
  createHmac('sha256', process.env.ADMIN_PASSWORD ?? '')
    .update('claude-on-cms-session-v2')
    .digest()

const sign = (userId: string, expiry: string, userHash: string): string =>
  createHmac('sha256', signingKey()).update(`${userId}.${expiry}.${userHash}`).digest('hex')

/** Constant-time compare; length mismatch is itself a mismatch. */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}

/* --------------------------------- sign in --------------------------------- */

export interface SignInResult {
  actor: Actor | null
  error?: string
}

/**
 * Local accounts, with the owner checked first so a broken users file can
 * never lock the site's own operator out. A missing username still verifies a
 * decoy hash, so a missing account and a wrong password take the same time.
 */
export async function signIn(username: string, password: string): Promise<SignInResult> {
  if (!adminEnabled()) {
    return { actor: null, error: 'The editor is switched off.' }
  }
  const wanted = username.trim()
  if (!wanted || !password) {
    await verifyDecoy(password)
    return { actor: null, error: 'That name and password don’t match.' }
  }

  if (wanted.toLowerCase() === ownerUsername().toLowerCase()) {
    // the bootstrap owner: compared constant-time against the env password
    if (safeEqual(password, process.env.ADMIN_PASSWORD ?? '')) {
      return { actor: ownerActor() }
    }
    return { actor: null, error: 'That name and password don’t match.' }
  }

  const user = await findByUsername(wanted)
  if (!user) {
    await verifyDecoy(password)
    return { actor: null, error: 'That name and password don’t match.' }
  }
  const ok = await verifyPassword(password, user.hash)
  if (!ok) return { actor: null, error: 'That name and password don’t match.' }
  if (!isActive(user)) return { actor: null, error: 'That name and password don’t match.' }
  return { actor: actorOf(user) }
}

/* --------------------------------- cookies --------------------------------- */

async function hashFor(userId: string): Promise<string | null> {
  if (userId === OWNER_ID) return OWNER_HASH_SURROGATE
  const user = await getUser(userId)
  if (!user || !isActive(user)) return null
  return user.hash
}

export async function issueSession(actor: Actor): Promise<string> {
  const expiry = String(Date.now() + SESSION_MS)
  const userHash = (await hashFor(actor.id)) ?? OWNER_HASH_SURROGATE
  return `${actor.id}.${expiry}.${sign(actor.id, expiry, userHash)}`
}

/**
 * The signed-in person, or null. Split from the RIGHT, so a future id shape
 * holding a dot cannot quietly split wrong. Re-reads the account every call.
 */
export async function currentActor(cookieHeader: string | undefined | null): Promise<Actor | null> {
  if (!adminEnabled()) return null
  const token = readCookie(cookieHeader ?? undefined, COOKIE_NAME)
  if (!token) return null

  const lastDot = token.lastIndexOf('.')
  const secondDot = token.lastIndexOf('.', lastDot - 1)
  if (lastDot === -1 || secondDot === -1) return null
  const userId = token.slice(0, secondDot)
  const expiry = token.slice(secondDot + 1, lastDot)
  const mac = token.slice(lastDot + 1)

  const at = Number(expiry)
  if (!Number.isFinite(at) || at <= Date.now()) return null

  const userHash = await hashFor(userId)
  if (userHash === null) return null
  if (!safeEqual(mac, sign(userId, expiry, userHash))) return null

  if (userId === OWNER_ID) return ownerActor()
  const user = await getUser(userId)
  return user && isActive(user) ? actorOf(user) : null
}

export function sessionCookie(value: string): string {
  const maxAge = Math.floor(SESSION_MS / 1000)
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
}

export const clearedCookie = (): string =>
  `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`

export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=')
    if (k === name) return rest.join('=')
  }
  return undefined
}
