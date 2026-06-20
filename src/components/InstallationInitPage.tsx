import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Terminal } from 'lucide-react'
import { installationSteps } from '../data/claudeCodeProgress'
import Reveal from './ui/Reveal'
import CodeBlock from './ui/CodeBlock'
import ModuleProgressCard from './ModuleProgressCard'

/* A deliberately simple, beginner-friendly walkthrough — three clear steps to
   get Claude Code running and pointed at a project. Curated in code so the
   flow stays clean (the Notion sync drives the other sections). */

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
      body: 'Open your terminal and paste the line for your system.',
      commands: [
        { label: 'macOS · Linux', lang: 'bash', code: 'curl -fsSL https://claude.ai/install.sh | bash' },
        { label: 'Windows (PowerShell)', lang: 'powershell', code: 'irm https://claude.ai/install.ps1 | iex' },
      ],
    }
  }
  if (step.id === 'sign-in') {
    return {
      title: step.label,
      body: 'Start Claude Code and log in with your Claude account when it asks.',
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

export default function InstallationInitPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <Reveal>
        <p className="text-lg leading-relaxed text-muted">
          Claude Code lives in your terminal. Here's how to install it and point it at your first
          project — about three minutes, no setup headaches.
        </p>
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-line bg-white/[0.02] px-5 py-4 text-sm leading-relaxed text-muted">
          <Terminal size={16} className="mt-0.5 shrink-0 text-coral" />
          <span>
            You'll need a <span className="text-ink">terminal</span> and a{' '}
            <span className="text-ink">Claude account</span> (Pro, Max, Team, or a Console API key).
          </span>
        </div>
      </Reveal>

      <Reveal delay={0.04}>
        <div className="mt-6">
          <ModuleProgressCard moduleId="installation-init" showLink />
        </div>
      </Reveal>

      <ol className="mt-10 space-y-5">
        {STEPS.map((step, i) => (
          <Reveal key={step.title} delay={i === 0 ? 0 : 0.05}>
            <li className="flex gap-5">
              {/* number + connecting line */}
              <div className="flex flex-col items-center">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-coral to-peach font-display text-lg font-semibold text-bg shadow-[0_6px_18px_rgba(217,119,87,0.4)]">
                  {i + 1}
                </span>
                {i < STEPS.length - 1 && (
                  <span className="mt-2 w-px flex-1 bg-gradient-to-b from-coral/40 to-transparent" />
                )}
              </div>

              <div className="card mb-1 min-w-0 flex-1 rounded-3xl p-6 md:p-7">
                <h3 className="font-display text-xl font-medium text-ink md:text-2xl">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{step.body}</p>

                <div className="mt-4 space-y-3">
                  {step.commands.map((c, ci) => (
                    <div key={ci}>
                      {c.label && (
                        <p className="mb-2 font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
                          {c.label}
                        </p>
                      )}
                      <CodeBlock lang={c.lang} code={c.code} />
                    </div>
                  ))}
                </div>

                {step.note && (
                  <p className="mt-4 text-sm leading-relaxed text-faint">{step.note}</p>
                )}
              </div>
            </li>
          </Reveal>
        ))}
      </ol>

      {/* next up — initialize */}
      <Reveal delay={0.05}>
        <Link
          to="/claude-code/init"
          className="card card-hover group mt-8 flex items-center gap-4 rounded-3xl p-6 md:p-7"
        >
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">next up</p>
            <h3 className="mt-1.5 font-display text-xl font-medium text-ink">
              Initialize your project
            </h3>
            <p className="mt-1.5 leading-relaxed text-muted">
              Claude Code is installed. Next, run{' '}
              <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.85em] text-peach">
                /init
              </code>{' '}
              so it learns how your project works.
            </p>
          </div>
          <ArrowRight
            size={22}
            className="shrink-0 text-faint transition-all duration-300 group-hover:translate-x-1 group-hover:text-coral"
          />
        </Link>
      </Reveal>
    </div>
  )
}
