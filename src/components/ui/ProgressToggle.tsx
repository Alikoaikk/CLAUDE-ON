import type { ProgressState } from '../../data/claudeCodeProgress'

const OPTIONS: { value: ProgressState; label: string }[] = [
  { value: 'Not started', label: 'Not started' },
  { value: 'In progress', label: 'In progress' },
  { value: 'Done', label: 'Done' },
]

export default function ProgressToggle({
  value,
  onChange,
  disabled = false,
  className = '',
}: {
  value: ProgressState
  onChange: (value: ProgressState) => void
  disabled?: boolean
  className?: string
}) {
  return (
    <div className={`inline-flex rounded-full border border-line bg-white/[0.03] p-1 ${className}`.trim()}>
      {OPTIONS.map((option) => {
        const active = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              disabled
                ? 'cursor-not-allowed opacity-50'
                : active
                  ? 'bg-coral text-bg shadow-sm'
                  : 'text-muted hover:text-ink'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
