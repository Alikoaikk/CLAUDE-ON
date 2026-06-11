import type { SectionStatus } from '../../data/subpages'

const styles: Record<SectionStatus, { dot: string; pill: string; pulse: boolean }> = {
  'Not started': {
    dot: 'bg-red-400',
    pill: 'border-red-400/25 bg-red-400/10 text-red-300',
    pulse: false,
  },
  'In progress': {
    dot: 'bg-yellow-400',
    pill: 'border-yellow-400/25 bg-yellow-400/10 text-yellow-300',
    pulse: true,
  },
  'Review Needed': {
    dot: 'bg-purple-400',
    pill: 'border-purple-400/25 bg-purple-400/10 text-purple-300',
    pulse: false,
  },
  Done: {
    dot: 'bg-green-400',
    pill: 'border-green-400/25 bg-green-400/10 text-green-300',
    pulse: false,
  },
}

/** Notion status property rendered as a pill (colors match Notion's). */
export default function StatusPill({ status }: { status: SectionStatus }) {
  const s = styles[status]
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${s.pill}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot} ${s.pulse ? 'animate-pulse-dot' : ''}`} />
      {status}
    </span>
  )
}
