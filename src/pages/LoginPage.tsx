import { useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import {
  ArrowRight,
  Mail,
  KeyRound,
  User,
  ShieldCheck,
  ArrowLeft,
  Lock,
  RefreshCw,
} from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { useProgress } from '../context/ProgressContext'

const inputClass =
  'w-full rounded-xl border border-line bg-bg py-3 pr-4 pl-11 text-ink transition-colors outline-none placeholder:text-faint focus:border-coral/40 focus:bg-elevated'

const primaryButtonClass =
  'mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-coral px-5 py-3 text-sm font-semibold text-bg shadow-lg shadow-coral/20 transition-opacity hover:bg-coral-bright disabled:cursor-not-allowed disabled:opacity-50'

const quietButtonClass =
  'block w-full text-center text-sm text-muted transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-50'

/** Which of the four things this screen can be doing right now. */
type Stage = 'form' | 'verify' | 'forgot' | 'reset'

/** The `form` stage takes its heading from the sign-in/sign-up mode instead. */
const HEADINGS: Record<Exclude<Stage, 'form'>, { eyebrow: string; title: string; lead: string }> = {
  verify: {
    eyebrow: 'Verification',
    title: 'Verify your email',
    lead: 'Enter the 6-digit code we emailed you.',
  },
  forgot: {
    eyebrow: 'Password reset',
    title: 'Reset your password',
    lead: 'We will email you a link that brings you straight back here.',
  },
  reset: {
    eyebrow: 'Password reset',
    title: 'Set a new password',
    lead: 'Choose a new password to finish signing in.',
  },
}

export default function LoginPage() {
  const {
    user,
    loading,
    signIn,
    signUp,
    verifyOtp,
    resendSignUpCode,
    sendPasswordReset,
    updatePassword,
    passwordRecovery,
    endPasswordRecovery,
    authLinkError,
    supabaseReady,
  } = useProgress()

  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [stage, setStage] = useState<Stage>('form')

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmNewPassword, setConfirmNewPassword] = useState('')

  const [error, setError] = useState<string | null>(
    authLinkError ? `${authLinkError.replace(/\.$/, '')}. Request a new one below.` : null,
  )
  const [message, setMessage] = useState<string | null>(null)
  // Per-submission, so the button can never stick on "Working…" because some
  // other part of the app is busy.
  const [busy, setBusy] = useState(false)

  // A reset link signs the reader in before they have typed a new password, so
  // the redirect below has to yield to the reset form or it would bounce them
  // to /profile with the old password still in force.
  const activeStage: Stage = passwordRecovery ? 'reset' : stage

  if (user && !passwordRecovery) return <Navigate to="/profile" replace />

  const isSignIn = mode === 'sign-in'

  const resetMessages = () => {
    setError(null)
    setMessage(null)
  }

  const switchMode = (next: 'sign-in' | 'sign-up') => {
    setMode(next)
    setStage('form')
    resetMessages()
    setFirstName('')
    setLastName('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setOtp('')
  }

  const goToVerification = async (reason: string) => {
    setStage('verify')
    setOtp('')
    const err = await resendSignUpCode(email)
    if (err) {
      setError(`${reason} We could not send a new code: ${err.message}`)
      return
    }
    setMessage(`${reason} We sent a fresh 6-digit code to ${email.trim()}.`)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()
    setBusy(true)
    try {
      if (isSignIn) {
        const err = await signIn(email, password)
        if (!err) return
        if (err.code === 'email_not_confirmed') {
          // The account exists but was never verified — the single most common
          // reason a real password "stops working". Carry them on rather than
          // making them guess.
          await goToVerification('This email has not been verified yet.')
          return
        }
        setError(err.message)
        return
      }

      if (password !== confirmPassword) {
        setError("Passwords don't match.")
        return
      }

      const err = await signUp(email, password, firstName, lastName)
      if (err) {
        setError(err.message)
        return
      }
      setStage('verify')
      setMessage(`We sent a 6-digit code to ${email.trim()}. Enter it below to finish signing in.`)
    } finally {
      setBusy(false)
    }
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()
    setBusy(true)
    try {
      const err = await verifyOtp(email, otp)
      if (err) setError(err.message)
      // on success, onAuthStateChange sets the session and the <Navigate> above redirects.
    } finally {
      setBusy(false)
    }
  }

  const handleResend = async () => {
    resetMessages()
    setBusy(true)
    try {
      const err = await resendSignUpCode(email)
      if (err) setError(err.message)
      else setMessage(`A new code is on its way to ${email.trim()}.`)
    } finally {
      setBusy(false)
    }
  }

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()
    setBusy(true)
    try {
      const err = await sendPasswordReset(email)
      if (err) {
        setError(err.message)
        return
      }
      setMessage(
        `If ${email.trim()} has an account, a reset link is on its way. Open it on this device to choose a new password.`,
      )
    } finally {
      setBusy(false)
    }
  }

  const handleNewPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()
    if (newPassword !== confirmNewPassword) {
      setError("Passwords don't match.")
      return
    }
    setBusy(true)
    try {
      const err = await updatePassword(newPassword)
      if (err) {
        setError(err.message)
        return
      }
      // Leaving recovery hands control back to the redirect at the top.
      endPasswordRecovery()
      setStage('form')
    } finally {
      setBusy(false)
    }
  }

  const heading =
    activeStage === 'form'
      ? {
          eyebrow: isSignIn ? 'Sign in' : 'Sign up',
          title: isSignIn ? 'Welcome back' : 'Create your account',
          lead: isSignIn ? 'Sign in to sync your progress.' : 'It takes less than a minute.',
        }
      : HEADINGS[activeStage]

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-bg px-4 py-12 text-ink">
      {/* ambient brand glow */}
      <div className="glow-blob animate-float-slow top-[-30%] left-[-12%] h-[42vmax] w-[42vmax] bg-coral/12" />
      <div className="glow-blob animate-float-slow right-[-14%] bottom-[-32%] h-[40vmax] w-[40vmax] bg-peach/10" />

      <Link
        to="/"
        className="absolute top-6 left-6 z-10 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={15} />
        Back to site
      </Link>

      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-md"
      >
        {/* single clean card */}
        <motion.div
          layout
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl border border-line bg-surface p-7 shadow-[var(--shadow-lift)] ring-1 ring-tint-1 md:p-9"
        >
          {/* subtle coral top hairline */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-coral/30" />

          {/* heading */}
          <div className="text-left">
            <span className="inline-flex items-center gap-2 font-mono text-xs font-medium tracking-[0.2em] text-coral uppercase">
              <Lock size={13} />
              {supabaseReady ? heading.eyebrow : 'Accounts'}
            </span>
            <h2 className="mt-3 font-display text-2xl font-semibold text-ink">
              {supabaseReady ? heading.title : 'Not switched on yet'}
            </h2>
            <p className="mt-1.5 text-sm text-muted">
              {supabaseReady
                ? heading.lead
                : 'Every lesson on this site is free to read without one.'}
            </p>
          </div>

          {!supabaseReady ? (
            /* Degraded, on purpose: no dead form, one clear sentence for the
               reader and the developer's fix folded away underneath it. */
            <div className="mt-7">
              <p className="rounded-xl border border-line bg-bg px-4 py-3 text-sm text-muted">
                Accounts aren't switched on for this site yet, so there is nothing to sign in to.
                Progress you mark on a lesson won't be remembered until they are.
              </p>
              <details className="group mt-4">
                <summary className="cursor-pointer font-mono text-[11px] tracking-[0.2em] text-faint uppercase transition-colors hover:text-muted">
                  Running this site?
                </summary>
                <p className="mt-3 text-xs leading-relaxed text-faint">
                  Set <code className="text-coral">VITE_SUPABASE_URL</code> and{' '}
                  <code className="text-coral">VITE_SUPABASE_ANON_KEY</code>, then run{' '}
                  <code className="text-coral">supabase.sql</code> in the Supabase SQL editor to
                  create the <code className="text-coral">module_progress</code> table.
                </p>
              </details>
              <Link
                to="/claude-code"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full border border-line px-5 py-3 text-sm font-medium text-muted transition-colors hover:border-coral/40 hover:text-ink"
              >
                Browse the course
                <ArrowRight size={15} />
              </Link>
            </div>
          ) : activeStage === 'form' ? (
            <>
              {/* mode toggle */}
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="mt-7 grid grid-cols-2 gap-1 rounded-full border border-line bg-bg p-1"
              >
                {(['sign-in', 'sign-up'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => switchMode(m)}
                    className={`relative rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                      mode === m ? 'text-bg' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {mode === m && (
                      <motion.span
                        layoutId="authPill"
                        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-coral shadow-sm shadow-coral/30"
                      />
                    )}
                    <span className="relative z-10">{m === 'sign-in' ? 'Sign in' : 'Sign up'}</span>
                  </button>
                ))}
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.form
                  key={mode}
                  initial={{ opacity: 0, x: isSignIn ? -12 : 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: isSignIn ? 12 : -12 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-6 space-y-4"
                  onSubmit={handleSubmit}
                >
                  {!isSignIn && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-2 block text-sm text-muted">First name</span>
                        <div className="relative">
                          <User
                            size={16}
                            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                          />
                          <input
                            type="text"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                            placeholder="First name"
                            autoComplete="given-name"
                            className={inputClass}
                            required
                          />
                        </div>
                      </label>
                      <label className="block">
                        <span className="mb-2 block text-sm text-muted">Last name</span>
                        <div className="relative">
                          <User
                            size={16}
                            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                          />
                          <input
                            type="text"
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value)}
                            placeholder="Last name"
                            autoComplete="family-name"
                            className={inputClass}
                            required
                          />
                        </div>
                      </label>
                    </div>
                  )}

                  <label className="block">
                    <span className="mb-2 block text-sm text-muted">Email</span>
                    <div className="relative">
                      <Mail
                        size={16}
                        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        // phone keyboards capitalize the first letter otherwise,
                        // which is a quiet cause of "my login stopped working"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        className={inputClass}
                        required
                      />
                    </div>
                  </label>

                  <label className="block">
                    <span className="mb-2 block text-sm text-muted">Password</span>
                    <div className="relative">
                      <KeyRound
                        size={16}
                        className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                      />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete={isSignIn ? 'current-password' : 'new-password'}
                        minLength={isSignIn ? undefined : 6}
                        className={inputClass}
                        required
                      />
                    </div>
                  </label>

                  {!isSignIn && (
                    <label className="block">
                      <span className="mb-2 block text-sm text-muted">Confirm password</span>
                      <div className="relative">
                        <KeyRound
                          size={16}
                          className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                        />
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          autoComplete="new-password"
                          minLength={6}
                          className={inputClass}
                          required
                        />
                      </div>
                    </label>
                  )}

                  <button type="submit" disabled={busy} className={primaryButtonClass}>
                    {busy ? 'Working…' : isSignIn ? 'Sign in' : 'Create account'}
                    <ArrowRight size={15} />
                  </button>

                  {isSignIn && (
                    <button
                      type="button"
                      onClick={() => {
                        resetMessages()
                        setStage('forgot')
                      }}
                      className={quietButtonClass}
                    >
                      Forgot your password?
                    </button>
                  )}
                </motion.form>
              </AnimatePresence>
            </>
          ) : activeStage === 'verify' ? (
            <form className="mt-7 space-y-4" onSubmit={handleVerify}>
              <label className="block">
                <span className="mb-2 block text-sm text-muted">6-digit code</span>
                <div className="relative">
                  <ShieldCheck
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="123456"
                    autoComplete="one-time-code"
                    maxLength={6}
                    className={`${inputClass} font-mono tracking-[0.3em]`}
                    required
                  />
                </div>
              </label>

              <button type="submit" disabled={busy} className={primaryButtonClass}>
                {busy ? 'Working…' : 'Verify & sign in'}
                <ArrowRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => void handleResend()}
                disabled={busy}
                className={`${quietButtonClass} inline-flex items-center justify-center gap-1.5`}
              >
                <RefreshCw size={13} />
                Resend code
              </button>

              <button
                type="button"
                onClick={() => switchMode('sign-in')}
                className={quietButtonClass}
              >
                Back to sign in
              </button>
            </form>
          ) : activeStage === 'forgot' ? (
            <form className="mt-7 space-y-4" onSubmit={handleForgot}>
              <label className="block">
                <span className="mb-2 block text-sm text-muted">Email</span>
                <div className="relative">
                  <Mail
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className={inputClass}
                    required
                  />
                </div>
              </label>

              <button type="submit" disabled={busy} className={primaryButtonClass}>
                {busy ? 'Working…' : 'Email me a reset link'}
                <ArrowRight size={15} />
              </button>

              <button
                type="button"
                onClick={() => {
                  resetMessages()
                  setStage('form')
                }}
                className={quietButtonClass}
              >
                Back to sign in
              </button>
            </form>
          ) : /* activeStage === 'reset' */ !user && !loading ? (
            <div className="mt-7 space-y-4">
              <p className="rounded-xl border border-line bg-bg px-4 py-3 text-sm text-muted">
                This reset link has expired or was already used. Ask for a new one and open it on
                this device.
              </p>
              <button
                type="button"
                onClick={() => {
                  resetMessages()
                  endPasswordRecovery()
                  setStage('forgot')
                }}
                className={primaryButtonClass}
              >
                Send a new link
                <ArrowRight size={15} />
              </button>
            </div>
          ) : (
            <form className="mt-7 space-y-4" onSubmit={handleNewPassword}>
              <label className="block">
                <span className="mb-2 block text-sm text-muted">New password</span>
                <div className="relative">
                  <KeyRound
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                  />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    minLength={6}
                    className={inputClass}
                    required
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-sm text-muted">Confirm new password</span>
                <div className="relative">
                  <KeyRound
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                  />
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="new-password"
                    minLength={6}
                    className={inputClass}
                    required
                  />
                </div>
              </label>

              <p className="text-xs text-faint">At least 6 characters.</p>

              <button type="submit" disabled={busy || loading} className={primaryButtonClass}>
                {busy || loading ? 'Working…' : 'Save password & continue'}
                <ArrowRight size={15} />
              </button>
            </form>
          )}

          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-coral/30 bg-coral/[0.06] px-4 py-3 text-sm text-coral"
            >
              {error}
            </p>
          )}
          {message && !error && (
            <p role="status" className="mt-4 rounded-xl border border-line bg-bg px-4 py-3 text-sm text-muted">
              {message}
            </p>
          )}

          {supabaseReady && activeStage === 'form' && (
            <p className="mt-6 border-t border-line pt-6 text-center text-sm text-faint">
              {isSignIn ? 'No account yet?' : 'Already registered?'}{' '}
              <button
                type="button"
                onClick={() => switchMode(isSignIn ? 'sign-up' : 'sign-in')}
                className="font-medium text-coral transition-colors hover:text-code"
              >
                {isSignIn ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          )}
        </motion.div>
      </motion.div>
    </div>
  )
}
