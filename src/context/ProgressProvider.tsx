import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ProgressContext } from './ProgressContext'
import { createClient, type Session } from '@supabase/supabase-js'
import {
  progressModules,
  type ProgressModule,
  type ProgressState,
  progressStates,
} from '../data/claudeCodeProgress'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseReady = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase = supabaseReady
  ? createClient(supabaseUrl!, supabaseAnonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null

type ProgressRow = { module_id: string; state: ProgressState }

function emptyStates() {
  return Object.fromEntries(progressModules.map((module) => [module.id, 'Not started' as ProgressState]))
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [states, setStates] = useState<Record<string, ProgressState>>(emptyStates)

  const user = session?.user ?? null

  const loadProgress = useCallback(async () => {
    if (!supabase || !user) {
      setStates(emptyStates())
      return
    }

    const { data, error } = await supabase
      .from('module_progress')
      .select('module_id,state')
      .eq('user_id', user.id)

    if (error) throw error

    const next = emptyStates()
    for (const row of (data ?? []) as ProgressRow[]) {
      if (row.module_id in next && progressStates.includes(row.state)) next[row.module_id] = row.state
    }
    setStates(next)
  }, [user])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setLoading(false)
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!loading) {
      void loadProgress()
    }
  }, [loadProgress, loading, user?.id])

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!supabase) return 'Supabase is not configured.'
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      return error?.message ?? null
    },
    [],
  )

  const signUp = useCallback(
    async (email: string, password: string, firstName: string, lastName: string, dob: string) => {
      if (!supabase) return 'Supabase is not configured.'
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { first_name: firstName, last_name: lastName, date_of_birth: dob } },
      })
      if (error) return error.message
      // With "Confirm email" on, Supabase doesn't error on a duplicate email (to
      // avoid leaking which addresses exist) — it returns a user with an empty
      // `identities` array instead. Treat that as "already registered".
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        return 'This email is already registered. Try signing in instead.'
      }
      return null
    },
    [],
  )

  const verifyOtp = useCallback(
    async (email: string, token: string) => {
      if (!supabase) return 'Supabase is not configured.'
      const { error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' })
      return error?.message ?? null
    },
    [],
  )

  const signOut = useCallback(async () => {
    if (!supabase) return
    // Clear local UI state immediately so the user is signed out even if the
    // server-side token revocation is slow or fails.
    setSession(null)
    setStates(emptyStates())
    // `scope: 'local'` only clears the session stored in this browser and never
    // needs a valid session on the server — so it won't error out (and leave the
    // user "stuck" signed in) when the refresh token is already expired/invalid.
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) console.error('Sign out failed:', error.message)
  }, [])

  const setModuleState = useCallback(
    async (moduleId: string, state: ProgressState) => {
      if (!supabase || !user) return 'Please sign in to save progress.'
      const next = {
        ...states,
        [moduleId]: state,
      }
      setStates(next)
      const { error } = await supabase.from('module_progress').upsert({
        user_id: user.id,
        module_id: moduleId,
        state,
      })
      return error?.message ?? null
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
      signIn,
      signUp,
      verifyOtp,
      signOut,
      setModuleState,
      refresh,
      supabaseReady,
    }),
    [loading, refresh, session, setModuleState, signIn, signOut, signUp, verifyOtp, states, user],
  )

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}
