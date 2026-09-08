import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ProgressContext, type AuthFailure } from './ProgressContext'
import { type Session } from '@supabase/supabase-js'
import { authLinkError, passwordRecoveryInUrl, supabase, supabaseReady } from './supabaseClient'
import {
  progressModules,
  type ProgressModule,
  type ProgressState,
  progressStates,
} from '../data/claudeCodeProgress'

type ProgressRow = { module_id: string; state: ProgressState }

function emptyStates() {
  return Object.fromEntries(progressModules.map((module) => [module.id, 'Not started' as ProgressState]))
}

/** The sentence shown when Supabase is switched off entirely. */
const NOT_CONFIGURED: AuthFailure = {
  code: 'not_configured',
  message: 'Accounts are not switched on for this site yet.',
}

/**
 * Turn a Supabase auth error into a sentence a reader can act on.
 *
 * Supabase's own wording is written for developers ("Invalid login
 * credentials", "Email not confirmed") and, on the two failures that actually
 * happen to people, says nothing about what to do next. Everything unmapped
 * falls through to the original message rather than a shrug, so a surprising
 * failure is still legible.
 */
function describeAuthError(error: unknown): AuthFailure {
  const err = error as { code?: string; status?: number; message?: string; name?: string }
  const code = err?.code ?? ''
  const message = err?.message ?? 'Something went wrong. Please try again.'

  switch (code) {
    case 'invalid_credentials':
      return {
        code,
        message:
          "That email and password don't match. If you signed up with a code, make sure you finished verification.",
      }
    case 'email_not_confirmed':
      return {
        code,
        message: 'This email has not been verified yet. Enter the code we just sent you.',
      }
    case 'user_already_exists':
    case 'email_exists':
      return { code, message: 'This email is already registered. Try signing in instead.' }
    case 'otp_expired':
      return { code, message: 'That code has expired. Ask for a new one and try again.' }
    case 'over_email_send_rate_limit':
      return {
        code,
        message: 'Too many emails have gone to that address. Wait about a minute, then try again.',
      }
    case 'over_request_rate_limit':
      return { code, message: 'Too many attempts. Wait about a minute, then try again.' }
    case 'weak_password':
      return { code, message: `${message} Use at least 6 characters.` }
    case 'same_password':
      return { code, message: 'That is already your password. Choose a different one.' }
    case 'email_address_invalid':
    case 'validation_failed':
      return { code, message: 'That does not look like a valid email address.' }
    case 'signup_disabled':
      return { code, message: 'New accounts are turned off for this site.' }
    case 'user_banned':
      return { code, message: 'This account has been suspended.' }
    case 'session_not_found':
    case 'session_expired':
      return { code, message: 'Your sign-in link has expired. Request a new one.' }
    default:
      break
  }

  // No code and no status means the request never reached Supabase at all.
  if (!code && err?.status === undefined) {
    return {
      code: 'network',
      message: 'Could not reach the login service. Check your connection and try again.',
    }
  }
  if (err?.status === 429) {
    return { code: 'rate_limited', message: 'Too many attempts. Wait about a minute, then try again.' }
  }
  return { code: code || 'unknown', message }
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(supabaseReady)
  const [states, setStates] = useState<Record<string, ProgressState>>(emptyStates)
  const [progressError, setProgressError] = useState<string | null>(null)
  // seeded from the URL, because `detectSessionInUrl` may consume and emit the
  // recovery fragment before this component ever subscribes (see supabaseClient)
  const [passwordRecovery, setPasswordRecovery] = useState(passwordRecoveryInUrl && supabaseReady)

  const user = session?.user ?? null

  const loadProgress = useCallback(async () => {
    if (!supabase || !user) {
      setStates(emptyStates())
      setProgressError(null)
      return
    }

    const { data, error } = await supabase
      .from('module_progress')
      .select('module_id,state')
      .eq('user_id', user.id)

    if (error) {
      // Never throw: an unhandled rejection here would take the page down over
      // a missing table, which is exactly the case a deployer needs to be told
      // about in plain sight.
      setProgressError(error.message)
      return
    }

    const next = emptyStates()
    for (const row of (data ?? []) as ProgressRow[]) {
      if (row.module_id in next && progressStates.includes(row.state)) next[row.module_id] = row.state
    }
    setProgressError(null)
    setStates(next)
  }, [user])

  useEffect(() => {
    // no client ⇒ loading already started false; nothing to subscribe to
    if (!supabase) return

    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession)
      setLoading(false)
      // The reset link signs the reader in, so without this flag the app would
      // treat them as "already signed in" and skip the new-password form.
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      if (event === 'SIGNED_OUT') setPasswordRecovery(false)
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!loading) {
      // a fetch from an external system that sets state in its callbacks; the
      // signed-out branch resets synchronously, which the rule cannot tell
      // apart from a cascading render
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadProgress()
    }
  }, [loadProgress, loading, user?.id])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return NOT_CONFIGURED
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return error ? describeAuthError(error) : null
  }, [])

  const signUp = useCallback(
    async (email: string, password: string, firstName: string, lastName: string) => {
      if (!supabase) return NOT_CONFIGURED
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { first_name: firstName.trim(), last_name: lastName.trim() } },
      })
      if (error) return describeAuthError(error)
      // With "Confirm email" on, Supabase doesn't error on a duplicate email (to
      // avoid leaking which addresses exist) — it returns a user with an empty
      // `identities` array instead. Treat that as "already registered".
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        return {
          code: 'user_already_exists',
          message: 'This email is already registered. Try signing in instead.',
        }
      }
      return null
    },
    [],
  )

  const verifyOtp = useCallback(async (email: string, token: string) => {
    if (!supabase) return NOT_CONFIGURED
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'signup',
    })
    return error ? describeAuthError(error) : null
  }, [])

  const resendSignUpCode = useCallback(async (email: string) => {
    if (!supabase) return NOT_CONFIGURED
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim() })
    return error ? describeAuthError(error) : null
  }, [])

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) return NOT_CONFIGURED
    // The link lands back on this same screen, which then shows the
    // "set a new password" form off the PASSWORD_RECOVERY event.
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    })
    return error ? describeAuthError(error) : null
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    if (!supabase) return NOT_CONFIGURED
    const { error } = await supabase.auth.updateUser({ password })
    return error ? describeAuthError(error) : null
  }, [])

  const endPasswordRecovery = useCallback(() => setPasswordRecovery(false), [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    // Clear local UI state immediately so the user is signed out even if the
    // server-side token revocation is slow or fails.
    setSession(null)
    setStates(emptyStates())
    setPasswordRecovery(false)
    // `scope: 'local'` only clears the session stored in this browser and never
    // needs a valid session on the server — so it won't error out (and leave the
    // user "stuck" signed in) when the refresh token is already expired/invalid.
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) console.error('Sign out failed:', error.message)
  }, [])

  const setModuleState = useCallback(
    async (moduleId: string, state: ProgressState) => {
      if (!supabase || !user) return 'Please sign in to save progress.'
      const previous = states[moduleId] ?? 'Not started'
      // functional, so two quick toggles can't overwrite each other
      setStates((current) => ({ ...current, [moduleId]: state }))
      const { error } = await supabase.from('module_progress').upsert({
        user_id: user.id,
        module_id: moduleId,
        state,
        updated_at: new Date().toISOString(),
      })
      if (error) {
        // Put the button back where it was: a control that stays switched on
        // after the save failed is a lie about what the account holds.
        setStates((current) => ({ ...current, [moduleId]: previous }))
        return error.message
      }
      return null
    },
    [states, user],
  )

  const refresh = useCallback(async () => {
    await loadProgress()
  }, [loadProgress])

  const value = useMemo(
    () => ({
      session,
      user,
      loading,
      modules: progressModules as ProgressModule[],
      states,
      progressError,
      signIn,
      signUp,
      verifyOtp,
      resendSignUpCode,
      sendPasswordReset,
      updatePassword,
      passwordRecovery,
      endPasswordRecovery,
      authLinkError,
      signOut,
      setModuleState,
      refresh,
      supabaseReady,
    }),
    [
      endPasswordRecovery,
      loading,
      passwordRecovery,
      progressError,
      refresh,
      resendSignUpCode,
      sendPasswordReset,
      session,
      setModuleState,
      signIn,
      signOut,
      signUp,
      states,
      updatePassword,
      user,
      verifyOtp,
    ],
  )

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}
