import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { Terminal, BookOpenCheck, FileText, Rocket, PencilLine, Check } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import CodeBlock from '../components/ui/CodeBlock'
import ProgressToggle from '../components/ui/ProgressToggle'
import { useProgress } from '../context/ProgressContext'
import { progressModuleById } from '../data/claudeCodeProgress'
import { claudeCode } from '../data/subpages'

const code = (s: string) => (
  <code className="rounded bg-tint-2 px-1.5 py-0.5 font-mono text-[0.85em] text-code">{s}</code>
)

/* ── The 3-beat "how /init works" flow, as animated numbered steps ───────── */
const FLOW = [
  {
    icon: Terminal,
    title: 'You run /init',
    desc: 'One command, once, inside a Claude Code session.',
  },
  {
    icon: BookOpenCheck,
    title: 'Claude reads your project',
    desc: 'It scans your files, structure, and conventions to understand the codebase.',
  },
  {
    icon: FileText,
    title: 'It writes CLAUDE.md',
    desc: 'A short memo Claude loads at the start of every future session.',
  },
]

function FlowSteps() {
  return (
    <div className="relative">
      {/* connecting progress line (behind the cards, desktop only) */}
      <div
        aria-hidden
        className="absolute top-7 right-[16%] left-[16%] hidden md:block"
      >
        <motion.div
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="h-px origin-left bg-gradient-to-r from-coral/50 via-coral/30 to-coral/10"
        />
      </div>

      <div className="relative grid gap-5 md:grid-cols-3">
        {FLOW.map((node, i) => {
          const Icon = node.icon
          return (
            <motion.div
              key={node.title}
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.5, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="card rounded-3xl p-6"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-coral text-bg shadow-[0_8px_22px_rgba(217,119,87,0.35)]">
                  <Icon size={22} />
                </span>
                <span className="font-display text-4xl font-semibold text-tint-2 tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
              </div>
              <h4 className="mt-5 font-display text-lg font-medium text-ink">{node.title}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{node.desc}</p>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

/* ── The areas a good CLAUDE.md covers, shown as an animated card grid with
      visible, copyable example snippets ──────────────────────────────────── */
interface ClaudeMdSection {
  title: string
  blurb: string
  example: string
}

const CLAUDE_MD_SECTIONS: ClaudeMdSection[] = [
  {
    title: 'Commands',
    blurb: 'The build, dev, lint, and test commands — so Claude never guesses the right script name.',
    example: `## Commands

- \`npm run dev\` — start the dev server
- \`npm run build\` — type-check + build
- \`npm run lint\` — ESLint across the repo
- \`npm run test\` — run the test suite`,
  },
  {
    title: 'Code style & conventions',
    blurb: 'The patterns your codebase already follows, so new code matches the rest.',
    example: `## Code style

- TypeScript, no \`any\`; explicit types
- Functional React components + hooks
- Tailwind utility classes only
- Imports: external, then \`../\`, then \`./\``,
  },
  {
    title: 'Architecture overview',
    blurb: 'A short map of the project, so Claude knows where things live before searching.',
    example: `## Architecture

- \`src/pages/\` — route-level pages
- \`src/components/ui/\` — shared primitives
- \`src/data/\` — typed content adapters
- Routing is client-side (react-router)`,
  },
  {
    title: "Do's and don'ts",
    blurb: 'Hard constraints and guardrails that keep Claude inside the lines every session.',
    example: `## Rules

- DO reuse existing UI components
- DO keep changes scoped to the task
- DON'T edit generated files by hand
- DON'T commit unless asked`,
  },
  {
    title: 'Conditional rules',
    blurb: '"When working on X, do Y" — behavior applied only where it\'s relevant.',
    example: `## When working on...

- ...the API: update the OpenAPI spec
- ...styles: use tokens, no raw hex
- ...migrations: never edit applied ones
- ...auth: add a test for the new path`,
  },
  {
    title: 'Testing & workflow',
    blurb: 'How to verify changes and how your team ships them — tests plus branch/PR conventions.',
    example: `## Testing & PRs

- Run \`npm run test\` before finishing
- New features need a test
- Branch off \`main\`; never push to it
- PR titles: \`type: short summary\``,
  },
]

function SectionCard({ section }: { section: ClaudeMdSection }) {
  return (
    <div className="card flex h-full flex-col rounded-3xl p-6">
      <h4 className="font-display text-lg font-medium text-ink">{section.title}</h4>
      <p className="mt-1.5 text-sm leading-relaxed text-muted">{section.blurb}</p>
      <div className="mt-4">
        <CodeBlock lang="markdown" code={section.example} />
      </div>
    </div>
  )
}

const PROGRESS_MODULE_ID = 'init'

function ProgressRow() {
  const { user, states, setModuleState } = useProgress()
  const module = progressModuleById(PROGRESS_MODULE_ID)
  if (!module) return null

  const state = states[module.id] ?? 'Not started'

  return (
    <div className="mt-14 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted">Mark this section once you've run it.</p>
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

/** The "init" lesson — a guided, visual walkthrough of /init and the CLAUDE.md
 *  file it creates: an animated step flow, a live-feeling command, and a card
 *  grid of copyable examples. Curated in code, separate from Installation. */
export default function InitPage() {
  return (
    <SubpageLayout
      icon="🚀"
      title="Initialize your project"
      notionUrl={claudeCode.notionUrl}
      crumbs={[
        { label: 'Claude-ON', to: '/' },
        { label: 'Claude code', to: '/claude-code' },
        { label: 'Installation', to: '/claude-code/installation-init' },
      ]}
    >
      <div className="mx-auto max-w-4xl">
        {/* intro */}
        <Reveal>
          <span className="inline-flex items-center gap-2 rounded-full border border-coral/30 bg-coral/10 px-3.5 py-1.5 font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
            <Rocket size={13} /> your first real step
          </span>
          <h2 className="mt-5 font-display text-3xl leading-[1.15] font-semibold tracking-tight text-ink md:text-4xl">
            Teach Claude your project <span className="text-coral">in one command.</span>
          </h2>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            Once Claude Code is installed, introduce it to your codebase so it understands your
            project from the very first message instead of guessing.
          </p>
        </Reveal>

        {/* animated step flow */}
        <Reveal delay={0.05}>
          <div className="mt-12">
            <p className="mb-5 font-mono text-[11px] tracking-[0.3em] text-coral uppercase">
              how it works
            </p>
            <FlowSteps />
          </div>
        </Reveal>

        {/* run /init */}
        <Reveal delay={0.05}>
          <div className="card mt-8 rounded-3xl p-6 md:p-8">
            <div className="grid items-center gap-6 md:grid-cols-[1fr_1.1fr]">
              <div>
                <h3 className="font-display text-2xl font-medium text-ink">Run {code('/init')}</h3>
                <p className="mt-3 leading-relaxed text-muted">
                  Inside a session, type {code('/init')} once. Claude reads through your project and
                  writes a short {code('CLAUDE.md')} file at its root — usually in seconds.
                </p>
              </div>
              <CodeBlock lang="bash" code="/init" />
            </div>
          </div>
        </Reveal>

        {/* before / after payoff */}
        <Reveal delay={0.05}>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-line bg-tint-1 p-6">
              <p className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">
                without CLAUDE.md
              </p>
              <p className="mt-3 leading-relaxed text-muted">
                Claude has to <span className="text-ink">guess</span> your build command and
                re-discover your structure every session — you repeat the same context again and
                again.
              </p>
            </div>
            <div className="relative overflow-hidden rounded-3xl border border-coral/30 bg-coral/[0.07] p-6">
              <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
                with CLAUDE.md
              </p>
              <p className="mt-3 leading-relaxed text-muted">
                Claude already <span className="text-ink">knows</span> how to build, test, and lint —
                follows your patterns and gets things right on the{' '}
                <span className="text-ink">first try</span>.
              </p>
            </div>
          </div>
        </Reveal>

        {/* what CLAUDE.md is + editing it */}
        <Reveal delay={0.05}>
          <div className="mt-12">
            <h3 className="font-display text-2xl font-medium text-ink">
              The {code('CLAUDE.md')} file
            </h3>
            <p className="mt-3 max-w-2xl leading-relaxed text-muted">
              It's a plain markdown memo about your project, loaded at the start of{' '}
              <span className="text-ink">every</span> session. Edit it two ways: open it in your
              editor, or just ask Claude in plain language.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-elevated text-coral">
                <PencilLine size={17} />
              </span>
              <p className="text-sm text-muted">Try asking Claude directly:</p>
            </div>
            <div className="mt-4 space-y-3">
              <CodeBlock
                lang="bash"
                code="Add a rule to CLAUDE.md: always run `npm run lint` before finishing a task."
              />
              <CodeBlock
                lang="bash"
                code="When I work in the api/ folder, never edit the generated client — note that in CLAUDE.md."
              />
            </div>
          </div>
        </Reveal>

        {/* what a good CLAUDE.md contains — animated card grid, examples visible */}
        {/* wider than the reading column: break out to fill the layout */}
        <div className="mt-14 lg:mx-[calc(50%-50vw)] lg:px-[max(2rem,calc(50vw-42rem))]">
          <Reveal delay={0.05}>
            <div>
              <p className="font-mono text-[11px] tracking-[0.3em] text-coral uppercase">
                going further
              </p>
              <h3 className="mt-3 font-display text-2xl font-medium text-ink">
                What a good {code('CLAUDE.md')} contains
              </h3>
              <p className="mt-3 max-w-2xl leading-relaxed text-muted">
                No fixed template — but the most useful files tend to cover these areas. Each snippet
                is a starting point you can copy and adapt.
              </p>
            </div>
          </Reveal>

          <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {CLAUDE_MD_SECTIONS.map((section) => (
              <SectionCard key={section.title} section={section} />
            ))}
          </div>
        </div>

        {/* best practices */}
        <Reveal delay={0.05}>
          <div className="mt-14">
            <h3 className="font-display text-2xl font-medium text-ink">A few best practices</h3>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {[
                ['Keep it concise.', 'Short, specific instructions beat long prose — Claude reads the whole file every session.'],
                ['Be concrete.', 'Prefer exact commands and rules over vague advice like "write clean code".'],
                ['Keep it current.', "When a rule keeps getting repeated, that's a sign it belongs in the file."],
                ['Commit it.', 'Check it into the repo so the whole team shares the same context.'],
              ].map(([title, body]) => (
                <div key={title} className="flex gap-3 rounded-2xl border border-line bg-tint-1 p-4">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-coral/15 text-coral">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span className="text-sm leading-relaxed text-muted">
                    <span className="text-ink">{title}</span> {body}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        <ProgressRow />
      </div>
    </SubpageLayout>
  )
}
