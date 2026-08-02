/**
 * One shared password, exchanged for a signed, httpOnly session cookie.
 *
 * **No auth library, no user table, no password-reset flow** — for a handful of
 * people editing learning-site copy, that is the proportionate thing.
 *
 * Deliberately not enough for anything beyond content. There is no per-editor
 * identity, so attribution is impossible and the only audit trail is git
 * history. This must be said before anyone proposes putting real user data
 * behind it. (design.md §8)
 */

import { createHmac, timingSafeEqual } from 'node:crypto'

export const COOKIE_NAME = 'claude_on_cms'
const SESSION_MS = 8 * 60 * 60 * 1000 // 8 hours

/** A missing password is never a way in: no password set ⇒ admin is OFF. */
export const adminPassword = (): string => process.env.ADMIN_PASSWORD ?? ''
export const adminEnabled = (): boolean => adminPassword().length > 0

/** The signing key is derived from the password, so changing the password
 *  invalidates every existing session. */
const signingKey = (): Buffer =>
  createHmac('sha256', adminPassword()).update('claude-on-cms-session-v1').digest()

const sign = (value: string): string =>
  createHmac('sha256', signingKey()).update(value).digest('hex')

/** Constant-time compare; length mismatch is itself a mismatch. */
function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}

export function passwordMatches(candidate: string): boolean {
  if (!adminEnabled()) return false
  return safeEqual(candidate, adminPassword())
}

/** `expiry.HMAC(key, expiry)` */
export function issueSession(): string {
  const expiry = String(Date.now() + SESSION_MS)
  return `${expiry}.${sign(expiry)}`
}

export function sessionValid(cookie: string | undefined | null): boolean {
  if (!adminEnabled() || !cookie) return false
  const [expiry, mac] = cookie.split('.')
  if (!expiry || !mac) return false
  if (!safeEqual(mac, sign(expiry))) return false
  const at = Number(expiry)
  return Number.isFinite(at) && at > Date.now()
}

export function sessionCookie(value: string): string {
  const maxAge = Math.floor(SESSION_MS / 1000)
  return `${COOKIE_NAME}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`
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
