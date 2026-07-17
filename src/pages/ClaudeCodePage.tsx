import { useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useScroll } from 'motion/react'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowRight,
  Check,
  Circle,
  FolderSearch,
  FilePen,
  TerminalSquare,
  Bug,
  Sparkles,
} from 'lucide-react'
import { useProgress } from '../context/ProgressContext'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import { claudeCode, codeSections } from '../data/subpages'
import { progressStateToPercent, type ProgressState } from '../data/claudeCodeProgress'

const STATUS_PILL: Record<ProgressState, string> = {
  Done: 'bg-coral/15 text-coral border border-coral/30',
  'In progress': 'bg-peach/15 text-code border border-peach/30',
  'Not started': 'bg-elevated text-faint border border-line',
}

/* Visual icons for the "what it can do" feature tiles. Matched loosely by
   keyword so a Notion copy edit can't break the mapping — anything unmatched
   falls back to a generic spark. */
const CAPABILITY_ICONS: { test: RegExp; icon: LucideIcon }[] = [
  { test: /read|codebase|context/i, icon: FolderSearch },
  { test: /write|edit|file/i, icon: FilePen },
  { test: /run|command|terminal/i, icon: TerminalSquare },
  { test: /fix|bug|debug/i, icon: Bug },
  { test: /build|feature|help/i, icon: Sparkles },
]
const capabilityIcon = (cap: string): LucideIcon =>
  CAPABILITY_ICONS.find((c) => c.test.test(cap))?.icon ?? Sparkles

/* The curriculum, grouped into a guided learning path. Sections are matched by
   slug. The throwaway "Test page" is hidden. */
const PHASES: { label: string; hint: string; slugs: string[] }[] = [
  {
    label: 'Start here',
    hint: 'Get Claude Code running, then teach it about your project.',
    slugs: ['installation-init'],
  },
  {
    label: 'Core concepts',
    hint: 'The everyday knobs — how Claude thinks, reads your code, and responds.',
    slugs: ['models', 'modes', 'effort-thinking', 'files-context'],
  },
  {
    label: 'Power features',
    hint: 'Scale up with multi-agent workflows, external tools, and team setup.',
    slugs: ['agents-subagents', 'mcp-servers', 'api-auth', 'config-permissions'],
  },
  {
    label: 'Reference',
    hint: 'Hard-won notes worth keeping close.',
    slugs: ['tips-notes'],
  },
]

// Code-managed display overrides (installation now covers only install/sign-in)
const OVERRIDES: Record<string, { name?: string; description?: string }> = {
  'installation-init': { name: 'Installation', description: 'Install Claude Code and open it in your project.' },
}

interface Lesson {
  slug: string
  num: number
  icon: string
  name: string
  description: string
  to: string
}

function buildPhases() {
  const visible = codeSections.filter((s) => !/test/i.test(s.slug))
  const bySlug = new Map(visible.map((s) => [s.slug, s]))
  const used = new Set<string>()
  let n = 0

  const make = (slug: string): Lesson | null => {
    const s = bySlug.get(slug)
    if (!s) return null
    used.add(slug)
    const ov = OVERRIDES[slug]
    return {
      slug: s.slug,
      num: ++n,
      icon: s.icon,
      name: ov?.name ?? s.name,
      description: ov?.description ?? s.description,
      to: `/claude-code/${s.slug}`,
    }
  }

  const phases = PHASES.map((ph) => ({
    ...ph,
    items: ph.slugs.map(make).filter((x): x is Lesson => x !== null),
  })).filter((ph) => ph.items.length)

  const leftovers = visible
    .filter((s) => !used.has(s.slug))
    .map((s) => make(s.slug))
    .filter((x): x is Lesson => x !== null)
  if (leftovers.length) {
    phases.push({ label: 'More topics', hint: 'Everything else in the guide.', slugs: [], items: leftovers })
  }
  return phases
}

function LessonRow({ lesson, side }: { lesson: Lesson; side: 'left' | 'right' }) {
  const { states } = useProgress()
  const navigate = useNavigate()
  const state = (states[lesson.slug] ?? 'Not started') as ProgressState
  const done = progressStateToPercent(state) > 0

  return (
    <div className={`relative md:flex md:w-full ${side === 'left' ? 'md:justify-start' : 'md:justify-end'}`}>
      {/* node dot on the spine (desktop only) */}
      <span
        aria-hidden
        className={`absolute top-8 left-1/2 z-10 hidden h-3 w-3 -translate-x-1/2 rounded-full ring-4 ring-bg transition-colors md:block ${
          done ? 'bg-coral' : 'bg-line'
        }`}
      />
      <motion.div
        role="button"
        tabIndex={0}
        onClick={() => navigate(lesson.to)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            navigate(lesson.to)
          }
        }}
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="card card-hover group flex w-full cursor-pointer flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:gap-5 md:w-[46%]"
      >
        <span
          aria-hidden
          className={`relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl font-display text-3xl font-bold tabular-nums leading-none ring-1 transition-colors ${
            done
              ? 'bg-coral/15 text-coral ring-coral/45 shadow-[0_0_0_1px_rgba(217,119,87,0.15),0_6px_20px_-6px_rgba(217,119,87,0.5)]'
              : 'bg-elevated text-ink ring-line group-hover:ring-coral/40 group-hover:text-coral'
          }`}
        >
          <span className="font-mono text-xs font-semibold tracking-tight text-faint">#</span>
          {String(lesson.num).padStart(2, '0')}
        </span>
        <span className="sr-only">Section {lesson.num}.</span>
        <span className="hidden text-2xl sm:block" aria-hidden>
          {lesson.icon}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="font-display text-lg font-medium text-ink">{lesson.name}</h4>
          <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted sm:line-clamp-1">
            {lesson.description}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${STATUS_PILL[state]}`}
          >
            {state === 'Done' ? (
              <Check size={12} strokeWidth={3} aria-hidden />
            ) : (
              <Circle size={9} strokeWidth={0} fill="currentColor" aria-hidden />
            )}
            {state}
          </span>
          <ArrowRight
            size={18}
            aria-hidden
            className="text-faint opacity-0 transition-all group-hover:translate-x-0.5 group-hover:text-coral group-hover:opacity-100"
          />
        </div>
      </motion.div>
    </div>
  )
}

export default function ClaudeCodePage() {
  const { states } = useProgress()
  const phases = buildPhases()
  const all = phases.flatMap((p) => p.items)
  const ready = all.filter((s) => (states[s.slug] ?? 'Not started') === 'Done').length
  const pct = Math.round(
    all.reduce((sum, lesson) => sum + progressStateToPercent(states[lesson.slug]), 0) /
      Math.max(all.length, 1),
  )

  return (
    <SubpageLayout
      icon={claudeCode.icon}
      title={claudeCode.title}
      notionUrl={claudeCode.notionUrl}
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
    >
      {/* ---------------- hero ---------------- */}
      <Reveal>
        <div className="relative overflow-hidden rounded-[1.75rem] border border-line bg-elevated/40 px-6 py-10 md:px-12 md:py-14">
          {/* ambient depth */}
          <div
            aria-hidden
            className="glow-blob animate-float-slow top-[-55%] right-[-15%] h-[34vmax] w-[34vmax] bg-coral/14"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-coral/30"
          />
          <div className="relative">
            <div>
              <h2 className="font-display text-4xl leading-[1.05] font-semibold tracking-tight text-ink md:text-5xl">
                {claudeCode.title} <span className="text-coral">in your terminal.</span>
              </h2>
              <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted">
                {claudeCode.intro}
              </p>
            </div>
          </div>
        </div>
      </Reveal>

      {/* capabilities — feature grid */}
      <Reveal className="mt-14">
        <div className="flex items-center gap-3">
          <p className="font-mono text-xs tracking-[0.3em] text-coral uppercase">what it can do</p>
          <span className="h-px flex-1 bg-line" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {claudeCode.capabilities.map((cap, i) => {
            const Icon = capabilityIcon(cap)
            return (
              <motion.div
                key={cap}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                className="card flex items-center gap-3 rounded-xl px-3.5 py-2.5"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-coral/12 text-coral ring-1 ring-coral/25">
                  <Icon size={15} strokeWidth={1.75} />
                </span>
                <span className="text-sm leading-snug text-muted">{cap}</span>
              </motion.div>
            )
          })}
        </div>
        <p className="mt-5 flex items-center gap-2 text-sm text-faint italic">
          <Check size={14} strokeWidth={3} className="shrink-0 text-coral" aria-hidden />
          {claudeCode.capabilitiesOutro}
        </p>
      </Reveal>

      {/* ---------------- learning path ---------------- */}
      <Reveal className="mt-24">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-3 font-mono text-xs tracking-[0.35em] text-coral uppercase">the path</p>
            <h2 className="font-display text-[2.25rem] leading-tight font-semibold tracking-tight text-ink md:text-5xl">
              Learn it, step by step
            </h2>
            <p className="mt-4 max-w-prose leading-relaxed text-muted">
              Follow the path top to bottom, or jump to any lesson. Start with{' '}
              <span className="text-ink">Installation</span> — it's the only one fully written so
              far; the rest are on the way.
            </p>
          </div>
          <div className="w-full shrink-0 sm:w-56">
            <div className="mb-2 flex items-center justify-between font-mono text-xs text-faint">
              <span>{ready} of {all.length} done</span>
              <span className="text-coral">{pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-tint-2">
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: `${pct}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-coral"
              />
            </div>
          </div>
        </div>
      </Reveal>

      <PathSpine phases={phases} />
    </SubpageLayout>
  )
}

/* Connecting vertical line + zigzagging nodes for the learning path. The
   line's fill tracks scroll progress through the whole list (not per-phase),
   reinforcing "one continuous path" even though it's grouped into phases. */
function PathSpine({ phases }: { phases: ReturnType<typeof buildPhases> }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start center', 'end center'],
  })

  // Running offset of each phase's first item within the flattened list, so
  // node sides alternate continuously across phase boundaries.
  const offsets: number[] = []
  phases.reduce((acc, ph) => {
    offsets.push(acc)
    return acc + ph.items.length
  }, 0)

  return (
    <div ref={containerRef} className="relative mt-14 space-y-14">
      {/* track (full height, faint) */}
      <div
        aria-hidden
        className="absolute top-0 bottom-0 left-1/2 hidden w-px -translate-x-1/2 bg-line md:block"
      />
      {/* progress fill, scales down from the top as you scroll */}
      <motion.div
        aria-hidden
        style={{ scaleY: scrollYProgress }}
        className="absolute top-0 bottom-0 left-1/2 hidden w-px origin-top -translate-x-1/2 bg-gradient-to-b from-coral via-coral/70 to-coral/20 md:block"
      />

      {phases.map((ph, pi) => (
        <Reveal key={ph.label} delay={pi === 0 ? 0 : 0.05}>
          <div className="relative mb-5 flex items-baseline gap-4 md:bg-bg">
            <h3 className="font-display text-xl font-semibold text-ink">{ph.label}</h3>
            <span className="h-px flex-1 bg-line" />
            <span className="font-mono text-xs text-faint">{ph.items.length} lessons</span>
          </div>
          <p className="mb-6 max-w-prose text-sm leading-relaxed text-muted">{ph.hint}</p>
          <div className="space-y-6 md:space-y-10">
            {ph.items.map((lesson, li) => {
              const side = (offsets[pi] + li) % 2 === 0 ? 'left' : 'right'
              return <LessonRow key={lesson.to} lesson={lesson} side={side} />
            })}
          </div>
        </Reveal>
      ))}
    </div>
  )
}
