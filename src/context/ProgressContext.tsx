import { createContext, useContext } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import type { ProgressModule, ProgressState } from '../data/claudeCodeProgress'

/**
 * A failed auth call, already translated into something a reader can act on.
 *
 * The `code` is Supabase's own machine-readable one (`invalid_credentials`,
 * `email_not_confirmed`, …) and is kept alongside the sentence so the sign-in
 * screen can *do* something about a failure — resend a verification code, offer
 * a password reset — instead of only printing it.
 */
export interface AuthFailure {
  code: string
  message: string
}

export interface ProgressContextValue {
  session: Session | null
  user: User | null
  loading: boolean
  modules: ProgressModule[]
  states: Record<string, ProgressState>
  /** why the saved progress could not be read, if it could not be read */
  progressError: string | null
  signIn: (email: string, password: string) => Promise<AuthFailure | null>
  signUp: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
  ) => Promise<AuthFailure | null>
  verifyOtp: (email: string, token: string) => Promise<AuthFailure | null>
  /** send the sign-up confirmation code again */
  resendSignUpCode: (email: string) => Promise<AuthFailure | null>
  /** email a password-reset link back to this site */
  sendPasswordReset: (email: string) => Promise<AuthFailure | null>
  /** set a new password for the session a reset link opened */
  updatePassword: (password: string) => Promise<AuthFailure | null>
  /** true while this visit is in the middle of a password reset */
  passwordRecovery: boolean
  /** leave the password-reset flow (after finishing it, or on giving up) */
  endPasswordRecovery: () => void
  /** the message a dead reset or confirmation link arrived with, if any */
  authLinkError: string | null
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
