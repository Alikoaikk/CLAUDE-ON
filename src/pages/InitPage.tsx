import {
  Rocket,
  FileText,
  PencilLine,
  Terminal,
  Sparkles,
  FolderTree,
  ShieldCheck,
  GitBranch,
  Lightbulb,
} from 'lucide-react'
import type { ReactNode } from 'react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import CodeBlock from '../components/ui/CodeBlock'
import ModuleProgressCard from '../components/ModuleProgressCard'
import { claudeCode } from '../data/subpages'

const code = (s: string) => (
  <code className="rounded bg-tint-2 px-1.5 py-0.5 font-mono text-[0.85em] text-code">{s}</code>
)

/** A single CLAUDE.md section card: an icon, a title, a short "why", and an
 *  example markdown snippet rendered in the terminal-styled CodeBlock. */
function SectionCard({
  icon,
  title,
  children,
  example,
}: {
  icon: ReactNode
  title: string
  children: ReactNode
  example: string
}) {
  return (
    <div className="card card-hover h-full rounded-3xl p-6 md:p-7">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-elevated text-coral">
          {icon}
        </span>
        <h3 className="font-display text-lg font-medium text-ink md:text-xl">{title}</h3>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-muted">{children}</p>
      <div className="mt-4">
        <CodeBlock lang="markdown" code={example} />
      </div>
    </div>
  )
}

/** Starter page for the "init" part — a clean opening explanation, then a
 *  comprehensive guide to the CLAUDE.md file. Curated in code, separate
 *  from Installation. */
export default function InitPage() {
  return (
    <SubpageLayout
      icon="🚀"
      title="Initialize your project"
      notionUrl={claudeCode.notionUrl}
      crumbs={[
        { label: 'Claude-ON', to: '/' },
        { label: 'Claude code', to: '/claude-code' },
      ]}
    >
      <div className="mx-auto max-w-3xl">
        <Reveal>
          <p className="text-lg leading-relaxed text-muted">
            Once Claude Code is installed, the next step is to introduce it to your project — so it
            understands your code from the very first message.
          </p>
        </Reveal>

        <Reveal delay={0.04}>
          <div className="mt-6">
            <ModuleProgressCard moduleId="init" showLink />
          </div>
        </Reveal>

        <Reveal delay={0.05}>
          <div className="card mt-10 rounded-3xl p-6 md:p-8">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-coral text-bg shadow-[0_6px_18px_rgba(217,119,87,0.4)]">
              <Rocket size={20} />
            </span>
            <h2 className="mt-5 font-display text-2xl font-medium text-ink md:text-3xl">
              Run {code('/init')}
            </h2>
            <p className="mt-3 leading-relaxed text-muted">
              Inside a session, type {code('/init')} once. Claude reads through your project and
              writes a short {code('CLAUDE.md')} file at its root.
            </p>
            <div className="mt-5">
              <CodeBlock lang="bash" code="/init" />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-faint">
              {code('CLAUDE.md')} is a plain notes file about your project — the commands, conventions,
              and structure Claude should remember. It's loaded at the start of every session, and you
              can open and edit it anytime.
            </p>
          </div>
        </Reveal>

        {/* ── Beyond /init: what CLAUDE.md can do ───────────────────────── */}
        <Reveal delay={0.06}>
          <div className="mt-16">
            <p className="font-mono text-xs tracking-[0.25em] text-coral uppercase">
              going further
            </p>
            <h2 className="mt-3 font-display text-2xl font-medium text-ink md:text-3xl">
              The {code('CLAUDE.md')} file
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              {code('/init')} writes a first draft, but {code('CLAUDE.md')} is meant to grow with
              your project. Think of it as a memo Claude reads at the start of{' '}
              <span className="text-ink">every</span> session — the commands, conventions, and rules
              you'd otherwise have to repeat in each conversation.
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.07}>
          <div className="card mt-8 rounded-3xl p-6 md:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-elevated text-coral">
                <FileText size={20} />
              </span>
              <h3 className="font-display text-xl font-medium text-ink md:text-2xl">
                Why it matters
              </h3>
            </div>
            <p className="mt-4 leading-relaxed text-muted">
              Everything in {code('CLAUDE.md')} is loaded as context automatically. A good file means
              Claude already knows how to build, test, and lint your project, which patterns to
              follow, and what to avoid — so it gets things right on the first try instead of
              guessing.
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="card mt-6 rounded-3xl p-6 md:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-elevated text-coral">
                <PencilLine size={20} />
              </span>
              <h3 className="font-display text-xl font-medium text-ink md:text-2xl">
                Two ways to edit it
              </h3>
            </div>
            <p className="mt-4 leading-relaxed text-muted">
              Open {code('CLAUDE.md')} in your editor and write whatever you like — it's plain
              markdown. Or just <span className="text-ink">ask Claude</span> to do it for you, in
              plain language. Claude can add rules, conventions, and conditions to the file the same
              way it edits any other file.
            </p>
            <div className="mt-5 space-y-3">
              <CodeBlock
                lang="bash"
                code='Add a rule to CLAUDE.md: always run `npm run lint` before finishing a task.'
              />
              <CodeBlock
                lang="bash"
                code="When I work in the api/ folder, never edit the generated client — note that in CLAUDE.md."
              />
            </div>
            <p className="mt-4 text-sm leading-relaxed text-faint">
              Claude shows you the edit before saving, so you stay in control of what goes in.
            </p>
          </div>
        </Reveal>

        {/* what a good CLAUDE.md contains */}
        <Reveal delay={0.09}>
          <h3 className="mt-14 font-display text-xl font-medium text-ink md:text-2xl">
            What a good {code('CLAUDE.md')} contains
          </h3>
          <p className="mt-3 leading-relaxed text-muted">
            There's no fixed template, but the most useful files tend to cover these areas. Each
            section below shows a realistic snippet you can adapt.
          </p>
        </Reveal>

        <div className="mt-7 grid gap-5 md:grid-cols-2">
          <Reveal delay={0.1}>
            <SectionCard
              icon={<Terminal size={18} />}
              title="Commands"
              example={`## Commands

- \`npm run dev\` — start the dev server
- \`npm run build\` — type-check + production build
- \`npm run lint\` — ESLint across the repo
- \`npm run test\` — run the test suite`}
            >
              The build, dev, lint, and test commands Claude should use — so it never has to guess
              the right script name.
            </SectionCard>
          </Reveal>

          <Reveal delay={0.11}>
            <SectionCard
              icon={<Sparkles size={18} />}
              title="Code style & conventions"
              example={`## Code style

- TypeScript, no \`any\`; prefer explicit types
- Functional React components + hooks
- Style with Tailwind utility classes only
- Imports: external first, then \`../\`, then \`./\``}
            >
              The patterns and idioms your codebase already follows, so new code matches the rest of
              the project.
            </SectionCard>
          </Reveal>

          <Reveal delay={0.12}>
            <SectionCard
              icon={<FolderTree size={18} />}
              title="Architecture overview"
              example={`## Architecture

- \`src/pages/\` — route-level pages
- \`src/components/ui/\` — shared primitives
- \`src/data/\` — typed adapters over content
- Routing is client-side (react-router)`}
            >
              A short map of how the project is organized, so Claude knows where things live before
              it starts searching.
            </SectionCard>
          </Reveal>

          <Reveal delay={0.13}>
            <SectionCard
              icon={<ShieldCheck size={18} />}
              title="Do's and don'ts"
              example={`## Rules

- DO reuse existing UI components
- DO keep changes scoped to the task
- DON'T edit generated files by hand
- DON'T commit unless asked`}
            >
              Hard constraints and guardrails. Clear rules keep Claude inside the lines on every
              session.
            </SectionCard>
          </Reveal>

          <Reveal delay={0.14}>
            <SectionCard
              icon={<Lightbulb size={18} />}
              title="Conditional rules"
              example={`## When working on...

- ...the API: update the OpenAPI spec too
- ...styles: use design tokens, no raw hex
- ...migrations: never edit an applied one
- ...auth: add a test for the new path`}
            >
              "When working on X, do Y" guidance. These let you encode context-specific behavior the
              file applies only where it's relevant.
            </SectionCard>
          </Reveal>

          <Reveal delay={0.15}>
            <SectionCard
              icon={<GitBranch size={18} />}
              title="Testing & workflow"
              example={`## Testing & PRs

- Run \`npm run test\` before finishing
- New features need a test
- Branch off \`main\`; never push to it
- PR titles: \`type: short summary\``}
            >
              How to verify changes and how your team ships them — test commands plus branch and PR
              conventions.
            </SectionCard>
          </Reveal>
        </div>

        {/* best practices */}
        <Reveal delay={0.12}>
          <div className="card mt-12 rounded-3xl p-6 md:p-8">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-coral text-bg shadow-[0_6px_18px_rgba(217,119,87,0.4)]">
                <Lightbulb size={20} />
              </span>
              <h3 className="font-display text-xl font-medium text-ink md:text-2xl">
                A few best practices
              </h3>
            </div>
            <ul className="mt-5 space-y-3 text-muted">
              <li className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                <span className="leading-relaxed">
                  <span className="text-ink">Keep it concise.</span> Short, specific instructions beat
                  long prose — Claude reads the whole file every session.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                <span className="leading-relaxed">
                  <span className="text-ink">Be concrete.</span> Prefer exact commands and rules over
                  vague advice like "write clean code".
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                <span className="leading-relaxed">
                  <span className="text-ink">Keep it current.</span> Update it as the project evolves —
                  when a rule keeps getting repeated, that's a sign it belongs in {code('CLAUDE.md')}.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral" />
                <span className="leading-relaxed">
                  <span className="text-ink">Commit it.</span> Check {code('CLAUDE.md')} into the repo
                  so the whole team shares the same context.
                </span>
              </li>
            </ul>
          </div>
        </Reveal>
      </div>
    </SubpageLayout>
  )
}
