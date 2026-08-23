import { Link } from 'react-router-dom'
import { ArrowRight, Check, CircleCheckBig, Sparkles, TrendingUp } from 'lucide-react'
import { useProgress } from '../context/ProgressContext'
import { progressModuleById } from '../data/claudeCodeProgress'
import ProgressToggle from './ui/ProgressToggle'

export default function ModuleProgressCard({
  moduleId,
  showLink = false,
}: {
  moduleId: string
  showLink?: boolean
}) {
  const { user, states, setModuleState } = useProgress()
  const module = progressModuleById(moduleId)

  if (!module) return null

  const state = states[module.id] ?? 'Not started'
  const signedIn = Boolean(user)
  const done = state === 'Done'
  const inProgress = state === 'In progress'

  const steps = ['Not started', 'In progress', 'Done'] as const
  const currentStep = done ? 2 : inProgress ? 1 : 0

  const Icon = done ? CircleCheckBig : inProgress ? TrendingUp : Sparkles
  const heading = done
    ? 'Module complete'
    : inProgress
      ? 'Keep it going'
      : 'Track your progress'
  const blurb = done
    ? 'Nice work — you finished this module.'
    : inProgress
      ? "You're partway through. Mark it done when you're finished."
      : 'Mark this module as you go and pick up right where you left off.'

  return (
    <div className="relative overflow-hidden rounded-3xl border border-coral/25 bg-coral/[0.08] p-6 shadow-[0_10px_40px_-12px_color-mix(in_srgb,var(--color-coral)_35%,transparent)] md:p-7">
      {/* soft glow accent */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 rounded-full bg-coral/20 blur-3xl"
      />

      <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-[0_6px_18px_color-mix(in_srgb,var(--color-coral)_40%,transparent)] ${
              done
                ? 'bg-coral text-bg'
                : 'bg-coral/15 text-coral'
            }`}
          >
            <Icon size={22} strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
              {heading}
            </p>
            <h3 className="mt-1 font-display text-2xl font-medium text-ink">{module.title}</h3>
            <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-muted">{blurb}</p>
          </div>
        </div>

        {signedIn ? (
          <ProgressToggle
            value={state}
            onChange={(value) => void setModuleState(module.id, value)}
            className="shrink-0 self-start md:self-center"
          />
        ) : (
          <Link
            to="/login"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full bg-coral px-4 py-2 text-xs font-semibold text-bg shadow-[0_6px_18px_color-mix(in_srgb,var(--color-coral)_40%,transparent)] transition-colors hover:bg-coral-bright md:self-center"
          >
            <Sparkles size={14} />
            Sign in to save your progress
          </Link>
        )}
      </div>

      {/* 3-step status indicator */}
      <div className="relative mt-7 flex items-start">
        {steps.map((label, i) => {
          const isDone = i < currentStep
          const isActive = i === currentStep
          const filled = i <= currentStep
          return (
            <div key={label} className="relative flex flex-1 flex-col items-center">
              {/* connector to previous node */}
              {i > 0 && (
                <span
                  aria-hidden
                  className={`absolute top-[13px] right-1/2 left-[-50%] h-0.5 -translate-y-1/2 rounded-full transition-colors duration-500 ${
                    i <= currentStep
                      ? 'bg-coral'
                      : 'bg-line'
                  }`}
                />
              )}
              {/* node */}
              <span
                className={`relative z-10 flex items-center justify-center rounded-full transition-all duration-300 ${
                  isActive
                    ? 'h-7 w-7 bg-coral text-bg shadow-[0_4px_14px_color-mix(in_srgb,var(--color-coral)_50%,transparent)] ring-2 ring-coral/30 ring-offset-2 ring-offset-bg'
                    : filled
                      ? 'h-6 w-6 bg-coral text-bg'
                      : 'h-6 w-6 border-2 border-line bg-bg/60 text-faint'
                }`}
              >
                {isDone ? (
                  <Check size={14} strokeWidth={3} />
                ) : (
                  <span
                    className={`block rounded-full ${
                      isActive ? 'h-2 w-2 bg-bg' : 'h-1.5 w-1.5 bg-current'
                    }`}
                  />
                )}
              </span>
              {/* label */}
              <span
                className={`mt-2 text-center text-[11px] leading-tight transition-colors ${
                  isActive
                    ? 'font-semibold text-coral'
                    : filled
                      ? 'text-ink'
                      : 'text-faint'
                }`}
              >
                {label}
              </span>
            </div>
          )
        })}
      </div>

      {showLink && (
        <Link
          to={module.path}
          className="relative mt-5 inline-flex items-center gap-2 text-sm font-semibold text-coral transition-colors hover:text-code"
        >
          Open module <ArrowRight size={15} />
        </Link>
      )}
    </div>
  )
}
