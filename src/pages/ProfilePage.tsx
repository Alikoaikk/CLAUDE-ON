import { Link, Navigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  Gauge,
  LogOut,
  Sparkles,
  UserRound,
} from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import ProgressToggle from '../components/ui/ProgressToggle'
import { useProgress } from '../context/ProgressContext'
import {
  claudeCodeModules,
  progressStateToPercent,
  productModules,
  type ProgressModule,
  type ProgressState,
} from '../data/claudeCodeProgress'
import { claudeCode } from '../data/subpages'

/** Average of a group's per-module completion percentages, rounded. */
function groupPercent(modules: ProgressModule[], states: Record<string, ProgressState>) {
  if (modules.length === 0) return 0
  const total = modules.reduce(
    (sum, module) => sum + progressStateToPercent(states[module.id] ?? 'Not started'),
    0,
  )
  return Math.round(total / modules.length)
}

/** How many modules in a group are marked Done. */
function doneCount(modules: ProgressModule[], states: Record<string, ProgressState>) {
  return modules.filter((module) => (states[module.id] ?? 'Not started') === 'Done').length
}

/** Headline donut ring with a coral→peach gradient stroke on a faint track. */
function ProgressRing({ percent, size = 168 }: { percent: number; size?: number }) {
  const stroke = 14
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - Math.min(100, Math.max(0, percent)) / 100)
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <defs>
          <linearGradient id="profile-ring-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#d97757" />
            <stop offset="100%" stopColor="#e8a87c" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-white/[0.06]"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="url(#profile-ring-gradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-4xl font-semibold text-gradient">{percent}%</span>
        <span className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">overall</span>
      </div>
    </div>
  )
}

/** A single labelled completion bar used in the learning breakdown. */
function BreakdownBar({ label, percent }: { label: string; percent: number }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="truncate text-sm text-muted">{label}</span>
        <span className="shrink-0 font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
          {percent}%
        </span>
      </div>
      <ProgressBar percent={percent} />
    </div>
  )
}

function ProgressBar({ percent, className = '' }: { percent: number; className?: string }) {
  return (
    <div
      className={`h-2 w-full overflow-hidden rounded-full bg-white/[0.06] ${className}`.trim()}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-coral to-peach transition-[width] duration-700 ease-out"
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

interface ModuleGroupProps {
  eyebrow: string
  title: string
  modules: ProgressModule[]
  states: Record<string, ProgressState>
  hasUser: boolean
  setModuleState: (moduleId: string, state: ProgressState) => Promise<string | null>
  delay?: number
}

function ModuleGroup({
  eyebrow,
  title,
  modules,
  states,
  hasUser,
  setModuleState,
  delay = 0,
}: ModuleGroupProps) {
  const percent = groupPercent(modules, states)
  const done = doneCount(modules, states)

  return (
    <Reveal delay={delay}>
      <section className="card relative overflow-hidden rounded-3xl p-6 md:p-8">
        <div className="glow-blob top-[-40%] right-[-15%] h-[22vmax] w-[22vmax] bg-coral/10" />
        <div className="relative">
          {/* group header + group-level progress */}
          <div className="flex flex-col gap-5 border-b border-line pb-6 md:flex-row md:items-end md:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
                {eyebrow}
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
                {title}
              </h3>
              <p className="mt-2 text-sm text-faint">
                {done} of {modules.length} modules done
              </p>
            </div>
            <div className="w-full max-w-xs">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-sm text-muted">Group progress</span>
                <span className="font-display text-lg font-semibold text-ink">{percent}%</span>
              </div>
              <ProgressBar percent={percent} />
            </div>
          </div>

          {/* per-module rows */}
          <div className="mt-6 space-y-3">
            {modules.map((module) => {
              const state = states[module.id] ?? 'Not started'
              const modulePercent = progressStateToPercent(state)
              return (
                <div
                  key={module.id}
                  className="rounded-2xl border border-line bg-bg/40 p-5 transition-colors hover:border-coral/30"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3">
                        <h4 className="font-display text-lg font-medium text-ink">
                          {module.title}
                        </h4>
                        {state === 'Done' && (
                          <CheckCircle2 size={16} className="shrink-0 text-coral" />
                        )}
                      </div>
                      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
                        {module.description}
                      </p>
                      <div className="mt-3 flex items-center gap-3">
                        <ProgressBar percent={modulePercent} className="max-w-[12rem]" />
                        <span className="font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
                          {modulePercent}%
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-start gap-3 lg:items-end">
                      <ProgressToggle
                        value={state}
                        onChange={(value) => void setModuleState(module.id, value)}
                        disabled={!hasUser}
                      />
                      <Link
                        to={module.path}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-coral transition-colors hover:text-peach"
                      >
                        Open module <ArrowUpRight size={15} />
                      </Link>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </Reveal>
  )
}

export default function ProfilePage() {
  const { user, signOut, states, setModuleState, loading } = useProgress()

  if (!loading && !user) return <Navigate to="/login" replace />

  const firstName = (user?.user_metadata?.first_name as string | undefined)?.trim()
  const lastName = (user?.user_metadata?.last_name as string | undefined)?.trim()
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || null
  const displayName = fullName ?? user?.email ?? null

  const allModules = [...productModules, ...claudeCodeModules]
  const overallPercent = groupPercent(allModules, states)
  const overallDone = doneCount(allModules, states)

  // Claude Code is rolled up to a single stat — its sub-modules aren't listed here.
  const claudeCodePercent = groupPercent(claudeCodeModules, states)

  // "what you're on right now": first non-Done module (products first, then Claude Code).
  const currentModule =
    productModules.find((m) => (states[m.id] ?? 'Not started') !== 'Done') ??
    claudeCodeModules.find((m) => (states[m.id] ?? 'Not started') !== 'Done') ??
    null

  return (
    <SubpageLayout
      icon="🧑‍💻"
      title="Profile"
      status={user ? 'Done' : 'In progress'}
      notionUrl={claudeCode.notionUrl}
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
    >
      <div className="mx-auto max-w-5xl">
        {/* account header */}
        <Reveal>
          <div className="card relative overflow-hidden rounded-3xl p-6 md:p-9">
            <div className="glow-blob top-[-35%] left-[-20%] h-[28vmax] w-[28vmax] bg-coral/12" />
            <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-coral to-peach text-bg">
                  <UserRound size={20} />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
                    your account
                  </p>
                  <h2 className="mt-2 truncate font-display text-3xl font-semibold text-ink md:text-4xl">
                    {displayName ?? 'Sign in to save progress'}
                  </h2>
                  {user && fullName && (
                    <p className="mt-1 truncate text-sm text-faint">{user.email}</p>
                  )}
                  <p className="mt-3 max-w-2xl leading-relaxed text-muted">
                    Your progress is saved in the cloud and follows your login across every device.
                  </p>
                </div>
              </div>

              {user && (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex shrink-0 items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-coral/40 hover:text-ink"
                >
                  <LogOut size={16} />
                  Sign out
                </button>
              )}
            </div>
          </div>
        </Reveal>

        {/* at-a-glance stats row */}
        <Reveal delay={0.05}>
          <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-3">
            {/* overall completion */}
            <div className="card flex flex-col rounded-2xl p-5 sm:col-span-1">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">
                  overall
                </p>
                <Gauge size={16} className="text-coral" />
              </div>
              <p className="mt-3 font-display text-4xl font-semibold text-gradient">
                {overallPercent}%
              </p>
              <p className="mt-1 text-sm text-muted">
                {overallDone} of {allModules.length} modules complete
              </p>
              <ProgressBar percent={overallPercent} className="mt-4" />
            </div>

            {/* current module */}
            <div className="card flex flex-col rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">
                  right now
                </p>
                {currentModule ? (
                  <Compass size={16} className="text-coral" />
                ) : (
                  <Sparkles size={16} className="text-coral" />
                )}
              </div>
              <p className="mt-3 font-display text-xl font-medium text-ink">
                {currentModule?.title ?? 'All caught up'}
              </p>
              <p className="mt-1 text-sm text-muted">
                {currentModule
                  ? 'The next module to continue.'
                  : 'Every module is marked done — nice work.'}
              </p>
            </div>

            {/* continue link */}
            <div className="card flex flex-col rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">
                  continue
                </p>
                <ArrowRight size={16} className="text-coral" />
              </div>
              <p className="mt-3 text-sm text-muted">
                Pick up where you left off in the lessons.
              </p>
              <Link
                to={currentModule?.path ?? '/claude-code'}
                className="mt-auto inline-flex w-fit items-center gap-2 rounded-full bg-gradient-to-r from-coral to-peach px-4 py-2 text-sm font-semibold text-bg transition-opacity hover:opacity-95"
              >
                {currentModule ? 'Resume' : 'Open Claude Code'}
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </Reveal>

        {/* what you've learned so far — headline chart + breakdown */}
        <Reveal delay={0.07}>
          <section className="card relative mt-6 overflow-hidden rounded-3xl p-6 md:p-8">
            <div className="glow-blob right-[-15%] bottom-[-40%] h-[24vmax] w-[24vmax] bg-peach/10" />
            <div className="relative flex flex-col gap-8 lg:flex-row lg:items-center">
              <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
                <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
                  what you've learned so far
                </p>
                <ProgressRing percent={overallPercent} />
                <p className="max-w-xs text-sm text-muted">
                  {overallDone} of {allModules.length} modules complete across every Claude product
                  and the Claude Code curriculum.
                </p>
              </div>

              <div className="min-w-0 flex-1 space-y-4 border-line lg:border-l lg:pl-8">
                <p className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">
                  breakdown by area
                </p>
                {productModules.map((module) => (
                  <BreakdownBar
                    key={module.id}
                    label={module.title}
                    percent={progressStateToPercent(states[module.id] ?? 'Not started')}
                  />
                ))}
                <BreakdownBar label="Claude Code" percent={claudeCodePercent} />
              </div>
            </div>
          </section>
        </Reveal>

        {/* products — each Claude product type's situation */}
        <div className="mt-8 space-y-6">
          <ModuleGroup
            eyebrow="claude products"
            title="Claude products"
            modules={productModules}
            states={states}
            hasUser={!!user}
            setModuleState={setModuleState}
            delay={0.08}
          />
        </div>
      </div>
    </SubpageLayout>
  )
}
