/**
 * The Supabase client, in a module of its own so the provider component file
 * exports only components (which is what keeps fast refresh working).
 *
 * If the environment variables are unset, `supabase` is null and the app
 * degrades gracefully — no login, progress not persisted — rather than
 * crashing.
 */

import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseReady = Boolean(supabaseUrl && supabaseAnonKey)

/**
 * What the URL said before the client ate it.
 *
 * `detectSessionInUrl` consumes the `#access_token=…&type=recovery` fragment a
 * password-reset link arrives with and then strips it, and it emits
 * `PASSWORD_RECOVERY` while doing so — possibly *before* a component has had a
 * chance to subscribe with `onAuthStateChange`. Reading the fragment here, at
 * module scope and above `createClient`, is the one place that is guaranteed to
 * run first, so the reset form can never be missed because of that race.
 */
function readAuthFragment() {
  if (typeof window === 'undefined') return { recovery: false, error: null as string | null }
  const params = new URLSearchParams(
    (window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash) ||
      window.location.search.replace(/^\?/, ''),
  )
  const description = params.get('error_description')
  return {
    recovery: params.get('type') === 'recovery',
    // e.g. "Email link is invalid or has expired" on a stale reset link
    error: description ? description.replace(/\+/g, ' ') : null,
  }
}

const fragment = readAuthFragment()

/** True when this page load came from a password-reset link. */
export const passwordRecoveryInUrl = fragment.recovery

/** The message an expired or already-used auth link came back with, if any. */
export const authLinkError = fragment.error

export const supabase = supabaseReady
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null
