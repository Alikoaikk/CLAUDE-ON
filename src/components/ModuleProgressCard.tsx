import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useProgress } from '../context/ProgressContext'
import { progressModuleById, progressStateToPercent } from '../data/claudeCodeProgress'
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
  const percent = progressStateToPercent(state)
  const signedIn = Boolean(user)

  return (
    <div className="card rounded-3xl p-6 md:p-7">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">progress</p>
          <h3 className="mt-1.5 font-display text-2xl font-medium text-ink">{module.title}</h3>
          <p className="mt-1.5 max-w-prose leading-relaxed text-muted">{module.description}</p>
        </div>

        {signedIn ? (
          <ProgressToggle
            value={state}
            onChange={(value) => void setModuleState(module.id, value)}
          />
        ) : (
          <Link
            to="/login"
            className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs font-medium text-muted"
          >
            Sign in to save
          </Link>
        )}
      </div>

      {/* simple, clear progress bar */}
      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-sm font-medium text-ink">{state}</span>
          <span className="font-mono text-sm text-coral">{percent}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-coral to-peach transition-[width] duration-500 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>

      {showLink && (
        <Link
          to={module.path}
          className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-coral transition-colors hover:text-peach"
        >
          Open module <ArrowRight size={15} />
        </Link>
      )}
    </div>
  )
}
