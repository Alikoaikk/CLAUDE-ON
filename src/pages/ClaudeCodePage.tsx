import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Check, Terminal } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import StatusPill from '../components/ui/StatusPill'
import { claudeCode, codeSections, type SectionStatus } from '../data/subpages'

/* The curriculum, grouped into a guided learning path. Sections are matched by
   slug; the special "__init__" key is a curated, code-managed page that sits
   right after Installation. The throwaway "Test page" is hidden. */
const PHASES: { label: string; hint: string; slugs: string[] }[] = [
  {
    label: 'Start here',
    hint: 'Get Claude Code running, then teach it about your project.',
    slugs: ['installation-init', '__init__'],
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

// The curated init page lives outside the synced sections.
const INIT_LESSON = {
  icon: '🚀',
  name: 'Initialize your project',
  description: 'Run /init so Claude learns how your codebase works.',
  status: 'In progress' as SectionStatus,
  ready: true,
  to: '/claude-code/init',
}

interface Lesson {
  num: number
  icon: string
  name: string
  description: string
  status: SectionStatus | null
  ready: boolean
  to: string
}

function buildPhases() {
  const visible = codeSections.filter((s) => !/test/i.test(s.slug))
  const bySlug = new Map(visible.map((s) => [s.slug, s]))
  const used = new Set<string>()
  let n = 0

  const make = (slug: string): Lesson | null => {
    if (slug === '__init__') return { num: ++n, ...INIT_LESSON }
    const s = bySlug.get(slug)
    if (!s) return null
    used.add(slug)
    const ov = OVERRIDES[slug]
    return {
      num: ++n,
      icon: s.icon,
      name: ov?.name ?? s.name,
      description: ov?.description ?? s.description,
      status: s.status,
      ready: s.blocks.length > 0,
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

function LessonRow({ lesson }: { lesson: Lesson }) {
  const ready = lesson.ready
  return (
    <Link
      to={lesson.to}
      className="card card-hover group flex items-center gap-4 rounded-2xl p-5 sm:gap-5"
    >
      <span
        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-lg font-semibold tabular-nums ring-1 ${
          ready ? 'bg-coral/12 text-coral ring-coral/30' : 'bg-elevated text-faint ring-line'
        }`}
      >
        {String(lesson.num).padStart(2, '0')}
      </span>
      <span className="hidden text-2xl sm:block" aria-hidden>
        {lesson.icon}
      </span>
      <div className="min-w-0 flex-1">
        <h4 className="font-display text-lg font-medium text-ink">{lesson.name}</h4>
        <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted sm:line-clamp-1">
          {lesson.description}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        {ready ? (
          <span className="hidden items-center gap-1.5 rounded-full bg-coral/12 px-3 py-1 text-xs font-medium text-coral sm:inline-flex">
            Read
          </span>
        ) : (
          lesson.status && <StatusPill status={lesson.status} />
        )}
        <ArrowRight
          size={18}
          className="text-faint transition-all duration-300 group-hover:translate-x-1 group-hover:text-coral"
        />
      </div>
    </Link>
  )
}

export default function ClaudeCodePage() {
  const phases = buildPhases()
  const all = phases.flatMap((p) => p.items)
  const ready = all.filter((s) => s.ready).length
  const pct = Math.round((ready / all.length) * 100)

  return (
    <SubpageLayout
      icon={claudeCode.icon}
      title={claudeCode.title}
      status={claudeCode.status}
      notionUrl={claudeCode.notionUrl}
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
    >
      {/* ---------------- intro ---------------- */}
      <Reveal>
        <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 font-mono text-xs tracking-widest text-coral uppercase">
              <Terminal size={13} /> the tool
            </span>
            <h2 className="mt-5 font-display text-3xl leading-tight font-semibold text-ink md:text-4xl">
              Your terminal, with Claude living inside it.
            </h2>
            <p className="mt-4 max-w-prose text-lg leading-relaxed text-muted">{claudeCode.intro}</p>
          </div>

          {/* terminal motif */}
          <div className="card overflow-hidden rounded-2xl">
            <div className="flex items-center gap-1.5 border-b border-line px-4 py-3">
              <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
              <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
              <span className="h-3 w-3 rounded-full bg-[#28c840]" />
              <span className="ml-3 font-mono text-[10px] tracking-widest text-faint uppercase">claude code</span>
            </div>
            <div className="space-y-2 p-5 font-mono text-sm leading-relaxed">
              <p>
                <span className="text-faint">$ </span>
                <span className="text-ink">claude</span>
              </p>
              <p className="text-coral">● ready — type /help for commands</p>
              <p className="text-muted">› refactor the auth module to use sessions</p>
              <p className="text-faint">✦ editing src/auth.ts, lib/session.ts …</p>
            </div>
          </div>
        </div>
      </Reveal>

      {/* capabilities */}
      <Reveal className="mt-12">
        <div className="card rounded-3xl p-7 md:p-9">
          <p className="font-mono text-xs tracking-[0.3em] text-faint uppercase">what it can do</p>
          <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3.5 sm:grid-cols-2">
            {claudeCode.capabilities.map((cap) => (
              <div key={cap} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-coral/15 text-coral">
                  <Check size={13} strokeWidth={3} />
                </span>
                <span className="leading-relaxed text-muted">{cap}</span>
              </div>
            ))}
          </div>
          <p className="mt-6 border-t border-line pt-5 text-sm text-faint italic">
            {claudeCode.capabilitiesOutro}
          </p>
        </div>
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
              <span className="text-ink">Installation &amp; Init</span> — it's the only one fully
              written so far; the rest are on the way.
            </p>
          </div>
          <div className="w-full shrink-0 sm:w-56">
            <div className="mb-2 flex items-center justify-between font-mono text-xs text-faint">
              <span>{ready} of {all.length} ready</span>
              <span className="text-coral">{pct}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div
                initial={{ width: 0 }}
                whileInView={{ width: `${pct}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-coral to-peach"
              />
            </div>
          </div>
        </div>
      </Reveal>

      <div className="mt-14 space-y-14">
        {phases.map((ph, pi) => (
          <Reveal key={ph.label} delay={pi === 0 ? 0 : 0.05}>
            <div className="mb-5 flex items-baseline gap-4">
              <h3 className="font-display text-xl font-semibold text-ink">{ph.label}</h3>
              <span className="h-px flex-1 bg-line" />
              <span className="font-mono text-xs text-faint">{ph.items.length} lessons</span>
            </div>
            <p className="mb-6 max-w-prose text-sm leading-relaxed text-muted">{ph.hint}</p>
            <div className="space-y-3">
              {ph.items.map((lesson) => (
                <LessonRow key={lesson.to} lesson={lesson} />
              ))}
            </div>
          </Reveal>
        ))}
      </div>
    </SubpageLayout>
  )
}
