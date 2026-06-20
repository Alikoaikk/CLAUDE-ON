import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ArrowRight, Lock, Mail, KeyRound, User, ShieldCheck } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import { useProgress } from '../context/ProgressContext'
import { claudeCode } from '../data/subpages'

const inputClass =
  'w-full rounded-2xl border border-line bg-bg py-3 pr-4 pl-11 text-ink transition-colors outline-none placeholder:text-faint/60 focus:border-coral/40'

export default function LoginPage() {
  const { user, loading, signIn, signUp, verifyOtp, supabaseReady } = useProgress()
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [stage, setStage] = useState<'form' | 'verify'>('form')

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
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

    const err = await signUp(email, password, firstName, lastName)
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
    <SubpageLayout
      icon="🔐"
      title="Login"
      status="In progress"
      notionUrl={claudeCode.notionUrl}
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
    >
      <div className="mx-auto w-full max-w-md">
        <Reveal>
          <div className="card relative overflow-hidden rounded-3xl p-7 md:p-9">
            <div className="glow-blob top-[-30%] left-[-25%] h-[24vmax] w-[24vmax] bg-coral/12" />
            <div className="relative">
              {/* brand badge + heading */}
              <div className="flex flex-col items-center text-center">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-coral to-peach text-bg">
                  {stage === 'verify' ? <ShieldCheck size={20} /> : <Lock size={20} />}
                </span>
                <h2 className="mt-4 font-display text-3xl font-semibold text-ink">
                  {stage === 'verify'
                    ? 'Verify your email'
                    : isSignIn
                      ? 'Welcome back'
                      : 'Create your account'}
                </h2>
                <p className="mt-2 text-sm text-faint">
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
                        className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                          mode === m
                            ? 'bg-gradient-to-r from-coral to-peach text-bg'
                            : 'text-muted hover:text-ink'
                        }`}
                      >
                        {m === 'sign-in' ? 'Sign in' : 'Sign up'}
                      </button>
                    ))}
                  </div>

                  <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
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

                    <button
                      type="submit"
                      disabled={loading || !supabaseReady}
                      className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-coral to-peach px-5 py-3 text-sm font-semibold text-bg transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {loading ? 'Working…' : isSignIn ? 'Sign in' : 'Create account'}
                      <ArrowRight size={15} />
                    </button>
                  </form>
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

                  <button
                    type="submit"
                    disabled={loading || !supabaseReady}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-coral to-peach px-5 py-3 text-sm font-semibold text-bg transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                  >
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
                <p className="mt-4 rounded-2xl border border-coral/30 bg-coral/[0.06] px-4 py-3 text-sm text-coral">
                  {error}
                </p>
              )}
              {message && !error && (
                <p className="mt-4 rounded-2xl border border-line bg-bg px-4 py-3 text-sm text-muted">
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
                    className="font-medium text-coral transition-colors hover:text-peach"
                  >
                    {isSignIn ? 'Sign up' : 'Sign in'}
                  </button>
                </p>
              )}
            </div>
          </div>
        </Reveal>
      </div>
    </SubpageLayout>
  )
}
