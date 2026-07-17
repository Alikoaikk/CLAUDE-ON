import { createContext, useContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { ProgressModule, ProgressState } from '../data/claudeCodeProgress'

export interface ProgressContextValue {
  session: Session | null
  user: User | null
  loading: boolean
  modules: ProgressModule[]
  states: Record<string, ProgressState>
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    dob: string,
  ) => Promise<string | null>
  verifyOtp: (email: string, token: string) => Promise<string | null>
  signOut: () => Promise<void>
  setModuleState: (moduleId: string, state: ProgressState) => Promise<string | null>
  refresh: () => Promise<void>
  supabaseReady: boolean
}

export const ProgressContext = createContext<ProgressContextValue | null>(null)

export function useProgress() {
  const ctx = useContext(ProgressContext)
  if (!ctx) throw new Error('useProgress must be used within ProgressProvider')
  return ctx
}
