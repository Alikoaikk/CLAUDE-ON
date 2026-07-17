import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Bookmark } from 'lucide-react'
import { motion } from 'motion/react'
import { installationSteps, progressModuleById } from '../data/claudeCodeProgress'
import { useProgress } from '../context/ProgressContext'
import Reveal from './ui/Reveal'
import CodeBlock from './ui/CodeBlock'
import ProgressToggle from './ui/ProgressToggle'
import Collapse from './ui/Collapse'

/* A deliberately simple, beginner-friendly walkthrough — three clear steps to
   get Claude Code running and pointed at a project. Curated in code so the
   flow stays clean (the Notion sync drives the other sections).

   Design goal: minimal chrome, maximum readability. The content — the words
   and the copyable commands — is the focus, not decoration. */

interface Step {
  title: string
  body: string
  commands: { lang: string; code: string; label?: string }[]
  note?: ReactNode
}

const STEPS: Step[] = installationSteps.map((step) => {
  if (step.id === 'install') {
    return {
      title: step.label,
      body: 'Open your terminal and paste the line for your operating system.',
      commands: [
        { label: 'macOS · Linux', lang: 'bash', code: 'curl -fsSL https://claude.ai/install.sh | bash' },
        { label: 'Windows (PowerShell)', lang: 'powershell', code: 'irm https://claude.ai/install.ps1 | iex' },
      ],
    }
  }
  if (step.id === 'sign-in') {
    return {
      title: step.label,
      body: 'Start Claude Code, then log in with your Claude account when it asks.',
      commands: [{ lang: 'bash', code: 'claude' }],
      note: 'Already have Claude Pro or Max? Use that same login.',
    }
  }
  return {
    title: step.label,
    body: 'Move into the folder you want to work in, then launch Claude Code there.',
    commands: [{ lang: 'bash', code: 'cd my-project\nclaude' }],
  }
})

const PROGRESS_MODULE_ID = 'installation-init'

/* A quiet one-line progress control at the end of the guide. */
function ProgressRow() {
  const { user, states, setModuleState } = useProgress()
  const module = progressModuleById(PROGRESS_MODULE_ID)
  if (!module) return null

  const state = states[module.id] ?? 'Not started'

  return (
    <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted">Mark this section once you're set up.</p>
      {user ? (
        <ProgressToggle value={state} onChange={(value) => void setModuleState(module.id, value)} />
      ) : (
        <Link
          to="/login"
          className="inline-flex w-fit items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-coral/40 hover:text-ink"
        >
          Sign in to save progress
        </Link>
      )}
    </div>
  )
}

/* ── References — external links, matching the home page's References section
      exactly: a Collapse toggle with numbered, hover-sliding link rows. */
interface Reference {
  label: string
  meta: string
  url: string
  image: string
}

const REFERENCES: Reference[] = [
  {
    label: 'Claude Code — walkthrough',
    meta: '— watch on YouTube',
    url: 'https://youtu.be/9tmsq-Gvx6g?si=azNBCdy-OdOywYZ0',
    image: 'https://img.youtube.com/vi/9tmsq-Gvx6g/maxresdefault.jpg',
  },
  {
    label: 'AGENTS.md',
    meta: '— open agents.md',
    url: 'https://agents.md',
    image: '/assets/agents-md.png',
  },
]

function References() {
  return (
    <Collapse title="References" icon={<Bookmark size={18} className="text-muted" />}>
      <ul className="space-y-3">
        {REFERENCES.map((ref, i) => (
          <motion.li
            key={ref.url}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.08, duration: 0.4 }}
          >
            <a
              href={ref.url}
              target="_blank"
              rel="noreferrer"
              className="group flex items-center gap-3 rounded-xl border border-line bg-tint-1 px-5 py-4 transition-all duration-300 hover:translate-x-1 hover:border-coral/35 hover:bg-coral/[0.05]"
            >
              <span className="font-mono text-xs text-coral">{String(i + 1).padStart(2, '0')}</span>
              <span className="font-medium text-ink">{ref.label}</span>
              <span className="hidden text-sm text-faint sm:inline">{ref.meta}</span>
              <span className="ml-auto h-12 w-20 shrink-0 overflow-hidden rounded-lg border border-line bg-bg">
                <img
                  src={ref.image}
                  alt={ref.label}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                />
              </span>
              <ArrowUpRight size={16} className="shrink-0 text-faint transition-colors group-hover:text-coral" />
            </a>
          </motion.li>
        ))}
      </ul>
    </Collapse>
  )
}

/* Header shortcut to the Init lesson — same card language as the Claude Code
   learning-path rows (numbered badge, icon, hover ring), scaled down to a
   compact top-corner tile. */
export function InitHeaderLink() {
  return (
    <Link
      to="/claude-code/init"
      className="card card-hover group flex items-center gap-3 rounded-2xl px-4 py-2.5"
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-elevated font-display text-sm font-bold tabular-nums leading-none ring-1 ring-line transition-colors group-hover:bg-coral/15 group-hover:text-coral group-hover:ring-coral/45">
        1.1
      </span>
      <span aria-hidden className="relative h-px w-5 shrink-0 bg-line transition-colors group-hover:bg-coral/50" />
      <span className="min-w-0">
        <span className="block font-mono text-[10px] tracking-[0.2em] text-faint uppercase">next up</span>
        <span className="block font-display text-sm font-medium text-ink">Init</span>
      </span>
      <ArrowRight
        size={16}
        className="shrink-0 text-faint transition-all group-hover:translate-x-0.5 group-hover:text-coral"
      />
    </Link>
  )
}

export default function InstallationInitPage() {
  return (
    <div className="mx-auto max-w-2xl">
      {/* intro */}
      <Reveal>
        <h2 className="font-display text-2xl font-semibold text-ink md:text-3xl">
          Install Claude Code
        </h2>
        <p className="mt-3 text-lg leading-relaxed text-muted">
          Claude Code lives in your terminal. These three steps get it installed and pointed at your
          first project — about three minutes.
        </p>
        <p className="mt-4 text-sm leading-relaxed text-faint">
          You'll need a terminal and a Claude account (Pro, Max, Team, or a Console API key).
        </p>
      </Reveal>

      {/* steps — plain, numbered, content-first */}
      <div className="mt-12 space-y-12">
        {STEPS.map((step, i) => (
          <Reveal key={step.title} delay={i === 0 ? 0 : 0.04}>
            <section>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-sm font-medium text-coral tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="font-display text-xl font-medium text-ink">{step.title}</h3>
              </div>
              <p className="mt-2 ml-9 leading-relaxed text-muted">{step.body}</p>

              <div className="mt-4 ml-9 space-y-4">
                {step.commands.map((c, ci) => (
                  <div key={ci}>
                    {c.label && (
                      <p className="mb-2 text-xs font-medium text-faint">{c.label}</p>
                    )}
                    <CodeBlock lang={c.lang} code={c.code} />
                  </div>
                ))}

                {step.note && <p className="text-sm leading-relaxed text-faint">{step.note}</p>}
              </div>
            </section>
          </Reveal>
        ))}
      </div>

      {/* next up — initialize */}
      <Reveal delay={0.05}>
        <Link
          to="/claude-code/init"
          className="group mt-12 flex items-center gap-4 rounded-2xl border border-line bg-tint-1 p-5 transition-colors duration-200 hover:border-coral/40 hover:bg-coral/[0.05]"
        >
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">next up</p>
            <h3 className="mt-1.5 font-display text-lg font-medium text-ink">
              Initialize your project
            </h3>
            <p className="mt-1 leading-relaxed text-muted">
              Next, run{' '}
              <code className="rounded bg-tint-2 px-1.5 py-0.5 font-mono text-[0.85em] text-code">
                /init
              </code>{' '}
              so Claude learns how your project works.
            </p>
          </div>
          <ArrowRight
            size={20}
            className="shrink-0 text-faint transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-coral"
          />
        </Link>
      </Reveal>

      {/* references — matches the home page References toggle */}
      <Reveal delay={0.05}>
        <div className="mt-12">
          <References />
        </div>
      </Reveal>

      <ProgressRow />
    </div>
  )
}
