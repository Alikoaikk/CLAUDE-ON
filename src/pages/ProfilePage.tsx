import { useCallback, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  Compass,
  LogOut,
  Sparkles,
  UserRound,
} from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import ProgressToggle from '../components/ui/ProgressToggle'
import { useProgress } from '../context/ProgressContext'
import {
  PRODUCT_GROUP,
  progressModules,
  progressStateToPercent,
  type ProgressModule,
  type ProgressState,
} from '../data/claudeCodeProgress'
import { getPublishedPage } from '../data/cms'

/**
 * Everything tracked, split the way the site is shaped: a top-level page is a
 * product, and anything under a parent is one of that parent's lessons.
 *
 * Derived rather than listed, because both sides now come from the CMS —
 * adding a lesson must not mean editing this screen.
 */
const productModules: ProgressModule[] = progressModules.filter(
  (module) => module.group === PRODUCT_GROUP,
)

/** The course groups, in the order their lessons appear, each named by its own page. */
const courseGroups: { slug: string; title: string; modules: ProgressModule[] }[] = []
for (const module of progressModules) {
  if (module.group === PRODUCT_GROUP) continue
  const existing = courseGroups.find((group) => group.slug === module.group)
  if (existing) existing.modules.push(module)
  else {
    courseGroups.push({
      slug: module.group,
      // the parent page's own title, so renaming it renames this too
      title: getPublishedPage(module.group)?.title ?? module.group,
      modules: [module],
    })
  }
}

const courseModules: ProgressModule[] = courseGroups.flatMap((group) => group.modules)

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

/** Headline donut ring with a solid coral stroke on a faint track. */
function ProgressRing({ percent, size = 156 }: { percent: number; size?: number }) {
  const stroke = 13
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
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-tint-2"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="text-coral transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-4xl font-semibold text-coral">{percent}%</span>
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
      className={`h-2 w-full overflow-hidden rounded-full bg-tint-2 ${className}`.trim()}
      role="progressbar"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-coral transition-[width] duration-700 ease-out"
        style={{ width: `${percent}%` }}
      />
    </div>
  )
}

interface ModuleCardProps {
  module: ProgressModule
  states: Record<string, ProgressState>
  hasUser: boolean
  setModuleState: (moduleId: string, state: ProgressState) => Promise<string | null>
}

/** A single trackable module rendered as a self-contained card in the grid. */
function ModuleCard({ module, states, hasUser, setModuleState }: ModuleCardProps) {
  const state = states[module.id] ?? 'Not started'
  const modulePercent = progressStateToPercent(state)
  return (
    <div className="flex h-full flex-col rounded-2xl border border-line bg-bg/40 p-5 transition-colors hover:border-coral/30">
      <div className="flex items-start gap-3">
        <h4 className="min-w-0 flex-1 font-display text-lg font-medium text-ink">{module.title}</h4>
        {state === 'Done' && <CheckCircle2 size={16} className="mt-1 shrink-0 text-coral" />}
      </div>
      <p className="mt-1 text-sm leading-relaxed text-muted">{module.description}</p>

      <div className="mt-4 flex items-center gap-3">
        <ProgressBar percent={modulePercent} />
        <span className="shrink-0 font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
          {modulePercent}%
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <ProgressToggle
          value={state}
          onChange={(value) => void setModuleState(module.id, value)}
          disabled={!hasUser}
        />
        <Link
          to={module.path}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-coral transition-colors hover:text-code"
        >
          Open module <ArrowUpRight size={15} />
        </Link>
      </div>
    </div>
  )
}

/** The quiet in-between: a session is being restored and we don't know who this is yet. */
function ProfileLoading() {
  return (
    <SubpageLayout icon="🧑‍💻" title="Profile" crumbs={[{ label: 'Claude-ON', to: '/' }]} wide>
      <div className="card rounded-3xl p-6 md:p-8">
        <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">your account</p>
        <p className="mt-3 text-sm text-muted">Checking your session…</p>
      </div>
    </SubpageLayout>
  )
}

export default function ProfilePage() {
  const { user, signOut, states, setModuleState, loading, progressError } = useProgress()
  const [saveError, setSaveError] = useState<string | null>(null)

  /** Saving is optimistic in the provider; if it fails it rolls back, so say so. */
  const save = useCallback(
    async (moduleId: string, state: ProgressState) => {
      const err = await setModuleState(moduleId, state)
      setSaveError(err)
      return err
    },
    [setModuleState],
  )

  // Deciding while the session is still loading would either flash a signed-out
  // profile or bounce a signed-in reader to /login.
  if (loading) return <ProfileLoading />
  if (!user) return <Navigate to="/login" replace />

  const firstName = (user.user_metadata?.first_name as string | undefined)?.trim()
  const lastName = (user.user_metadata?.last_name as string | undefined)?.trim()
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || null
  const displayName = fullName ?? user.email ?? 'Your account'

  const allModules = [...productModules, ...courseModules]
  const overallPercent = groupPercent(allModules, states)
  const overallDone = doneCount(allModules, states)

  // Each course is rolled up to a single stat — its lessons aren't listed here.
  const productsDone = doneCount(productModules, states)

  // "what you're on right now": first non-Done module (products first, then Claude Code).
  const currentModule =
    productModules.find((m) => (states[m.id] ?? 'Not started') !== 'Done') ??
    courseModules.find((m) => (states[m.id] ?? 'Not started') !== 'Done') ??
    null

  return (
    <SubpageLayout
      icon="🧑‍💻"
      title="Profile"
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
      wide
    >
      {/* Saving is the whole point of an account, so a save that didn't happen
          says so here rather than only in the console. */}
      {(progressError ?? saveError) && (
        <p
          role="alert"
          className="mb-6 flex items-start gap-2.5 rounded-2xl border border-coral/30 bg-coral/[0.06] px-4 py-3 text-sm text-coral"
        >
          <CircleAlert size={16} className="mt-0.5 shrink-0" />
          <span>
            {progressError
              ? 'Your saved progress could not be loaded, so what you see below may be out of date.'
              : 'That change could not be saved, so it has been put back.'}{' '}
            <span className="text-muted">({progressError ?? saveError})</span>
          </span>
        </p>
      )}

      {/* top band: account + overall + resume, side by side on large screens */}
      <Reveal>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* account header — spans two columns on large screens */}
          <div className="card relative overflow-hidden rounded-3xl p-6 md:p-8 lg:col-span-2">
            <div className="glow-blob top-[-35%] left-[-20%] h-[28vmax] w-[28vmax] bg-coral/12" />
            <div className="relative flex h-full flex-col justify-between gap-6">
              <div className="flex min-w-0 items-start gap-4">
                <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-coral text-bg">
                  <UserRound size={20} />
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
                    your account
                  </p>
                  <h2 className="mt-2 truncate font-display text-3xl font-semibold text-ink md:text-4xl">
                    {displayName}
                  </h2>
                  {fullName && <p className="mt-1 truncate text-sm text-faint">{user.email}</p>}
                  <p className="mt-3 max-w-2xl leading-relaxed text-muted">
                    Your progress is saved in the cloud and follows your login across every device.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full border border-line px-4 py-2 text-sm font-medium text-muted transition-colors hover:border-coral/40 hover:text-ink"
              >
                <LogOut size={16} />
                Sign out
              </button>
            </div>
          </div>

          {/* overall progress ring */}
          <div className="card relative flex flex-col items-center justify-center gap-4 overflow-hidden rounded-3xl p-6 text-center md:p-8">
            <div className="glow-blob right-[-20%] bottom-[-30%] h-[24vmax] w-[24vmax] bg-coral/10" />
            <p className="relative font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
              your progress
            </p>
            <ProgressRing percent={overallPercent} />
            <p className="relative text-sm text-muted">
              {overallDone} of {allModules.length} modules complete
            </p>
          </div>
        </div>
      </Reveal>

      {/* resume + breakdown band */}
      <Reveal delay={0.05}>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* resume / current module */}
          <div className="card relative flex flex-col overflow-hidden rounded-3xl p-6 md:p-8">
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
            <h3 className="mt-3 font-display text-xl font-medium text-ink">
              {currentModule?.title ?? 'All caught up'}
            </h3>
            <p className="mt-1 text-sm text-muted">
              {currentModule
                ? 'The next module to continue.'
                : 'Every module is marked done — nice work.'}
            </p>
            <Link
              to={currentModule?.path ?? '/claude-code'}
              className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-coral px-4 py-2 text-sm font-semibold text-bg transition-opacity hover:opacity-95"
            >
              {currentModule ? 'Resume' : 'Open Claude Code'}
              <ArrowRight size={15} />
            </Link>
          </div>

          {/* breakdown by area — spans two columns on large screens */}
          <div className="card relative overflow-hidden rounded-3xl p-6 md:p-8 lg:col-span-2">
            <div className="glow-blob right-[-15%] bottom-[-40%] h-[24vmax] w-[24vmax] bg-peach/10" />
            <p className="relative font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
              breakdown by area
            </p>
            <div className="relative mt-5 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
              {productModules.map((module) => (
                <BreakdownBar
                  key={module.id}
                  label={module.title}
                  percent={progressStateToPercent(states[module.id] ?? 'Not started')}
                />
              ))}
              {courseGroups.map((group) => (
                <BreakdownBar
                  key={group.slug}
                  label={`${group.title} lessons`}
                  percent={groupPercent(group.modules, states)}
                />
              ))}
            </div>
          </div>
        </div>
      </Reveal>

      {/* products — each Claude product type as a card in a responsive grid */}
      <Reveal delay={0.07}>
        <section className="mt-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
                claude products
              </p>
              <h3 className="mt-2 font-display text-2xl font-semibold text-ink md:text-3xl">
                Track each product
              </h3>
            </div>
            <p className="text-sm text-faint">
              {productsDone} of {productModules.length} products done
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {productModules.map((module) => (
              <ModuleCard
                key={module.id}
                module={module}
                states={states}
                hasUser
                setModuleState={save}
              />
            ))}
          </div>
        </section>
      </Reveal>
    </SubpageLayout>
  )
}
