import { useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { ArrowRight, Mail, KeyRound, User, ShieldCheck, ArrowLeft, Lock, Calendar } from 'lucide-react'
import { motion, AnimatePresence } from 'motion/react'
import { useProgress } from '../context/ProgressContext'

const inputClass =
  'w-full rounded-xl border border-line bg-bg py-3 pr-4 pl-11 text-ink transition-colors outline-none placeholder:text-faint focus:border-coral/40 focus:bg-elevated'

const primaryButtonClass =
  'mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-coral px-5 py-3 text-sm font-semibold text-bg shadow-lg shadow-coral/20 transition-opacity hover:bg-coral-bright disabled:cursor-not-allowed disabled:opacity-50'

export default function LoginPage() {
  const { user, loading, signIn, signUp, verifyOtp, supabaseReady } = useProgress()
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [stage, setStage] = useState<'form' | 'verify'>('form')

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [otp, setOtp] = useState('')

  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  if (user) return <Navigate to="/profile" replace />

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
    setDateOfBirth('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setOtp('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()

    if (isSignIn) {
      const err = await signIn(email, password)
      if (err) setError(err)
      return
    }

    if (password !== confirmPassword) {
      setError("Passwords don't match.")
      return
    }

    const err = await signUp(email, password, firstName, lastName, dateOfBirth)
    if (err) {
      setError(err)
      return
    }
    setStage('verify')
    setMessage(`We sent a 6-digit code to ${email}. Enter it below to finish signing in.`)
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    resetMessages()
    const err = await verifyOtp(email, otp.trim())
    if (err) setError(err)
    // on success, onAuthStateChange sets the session and the <Navigate> above redirects.
  }

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-bg px-4 py-12 text-ink">
      {/* ambient brand glow */}
      <div className="glow-blob animate-float-slow top-[-30%] left-[-12%] h-[42vmax] w-[42vmax] bg-coral/12" />
      <div className="glow-blob animate-float-slow bottom-[-32%] right-[-14%] h-[40vmax] w-[40vmax] bg-peach/10" />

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
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-coral/30"
          />
          {/* heading */}
          <div className="text-left">
                <span className="inline-flex items-center gap-2 font-mono text-xs font-medium tracking-[0.2em] text-coral uppercase">
                  <Lock size={13} />
                  {stage === 'verify' ? 'Verification' : isSignIn ? 'Sign in' : 'Sign up'}
                </span>
                <h2 className="mt-3 font-display text-2xl font-semibold text-ink">
                  {stage === 'verify'
                    ? 'Verify your email'
                    : isSignIn
                      ? 'Welcome back'
                      : 'Create your account'}
                </h2>
                <p className="mt-1.5 text-sm text-muted">
                  {stage === 'verify'
                    ? 'Enter the code we emailed you.'
                    : isSignIn
                      ? 'Sign in to sync your progress.'
                      : 'It takes less than a minute.'}
                </p>
              </div>

              {stage === 'form' ? (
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
                        <span className="relative z-10">
                          {m === 'sign-in' ? 'Sign in' : 'Sign up'}
                        </span>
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

                    {!isSignIn && (
                      <label className="block">
                        <span className="mb-2 block text-sm text-muted">Date of birth</span>
                        <div className="relative">
                          <Calendar
                            size={16}
                            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-faint"
                          />
                          <input
                            type="date"
                            value={dateOfBirth}
                            onChange={(e) => setDateOfBirth(e.target.value)}
                            autoComplete="bday"
                            className={inputClass}
                            required
                          />
                        </div>
                      </label>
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
                            className={inputClass}
                            required
                          />
                        </div>
                      </label>
                    )}

                    <button type="submit" disabled={loading || !supabaseReady} className={primaryButtonClass}>
                      {loading ? 'Working…' : isSignIn ? 'Sign in' : 'Create account'}
                      <ArrowRight size={15} />
                    </button>
                    </motion.form>
                  </AnimatePresence>
                </>
              ) : (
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

                  <button type="submit" disabled={loading || !supabaseReady} className={primaryButtonClass}>
                    {loading ? 'Working…' : 'Verify & sign in'}
                    <ArrowRight size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => switchMode('sign-up')}
                    className="block w-full text-center text-sm text-muted transition-colors hover:text-ink"
                  >
                    Back to sign up
                  </button>
                </form>
              )}

              {error && (
                <p className="mt-4 rounded-xl border border-coral/30 bg-coral/[0.06] px-4 py-3 text-sm text-coral">
                  {error}
                </p>
              )}
              {message && !error && (
                <p className="mt-4 rounded-xl border border-line bg-bg px-4 py-3 text-sm text-muted">
                  {message}
                </p>
              )}
              {!supabaseReady && (
                <p className="mt-4 text-center text-xs text-faint">
                  Set <code className="text-coral">VITE_SUPABASE_URL</code> and{' '}
                  <code className="text-coral">VITE_SUPABASE_ANON_KEY</code> to enable login.
                </p>
              )}

              {stage === 'form' && (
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
