import type { ReactNode } from 'react'
import { Check, Terminal } from 'lucide-react'
import Reveal from './ui/Reveal'
import CodeBlock from './ui/CodeBlock'

/* A deliberately simple, beginner-friendly walkthrough — four clear steps to
   get Claude Code running and pointed at a project. Curated in code so the
   flow stays clean (the Notion sync drives the other sections). */

interface Step {
  title: string
  body: ReactNode
  commands: { lang: string; code: string; label?: string }[]
  note?: ReactNode
}

const STEPS: Step[] = [
  {
    title: 'Install Claude Code',
    body: 'Open your terminal and paste the line for your system.',
    commands: [
      { label: 'macOS · Linux', lang: 'bash', code: 'curl -fsSL https://claude.ai/install.sh | bash' },
      { label: 'Windows (PowerShell)', lang: 'powershell', code: 'irm https://claude.ai/install.ps1 | iex' },
    ],
  },
  {
    title: 'Sign in',
    body: 'Start Claude Code and log in with your Claude account when it asks.',
    commands: [{ lang: 'bash', code: 'claude' }],
    note: 'Already have Claude Pro or Max? Use that same login.',
  },
  {
    title: 'Open your project',
    body: 'Move into the folder you want to work in, then launch Claude Code there.',
    commands: [{ lang: 'bash', code: 'cd my-project\nclaude' }],
  },
  {
    title: 'Let it learn your project',
    body: (
      <>
        Run <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.85em] text-peach">/init</code> once.
        Claude looks through your code and writes a short <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.85em] text-peach">CLAUDE.md</code> file
        so it remembers how your project works.
      </>
    ),
    commands: [{ lang: 'bash', code: '/init' }],
    note: 'CLAUDE.md is just a notes file — open it and tweak it whenever you like.',
  },
]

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

      <ol className="mt-12 space-y-5">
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

      {/* done */}
      <Reveal delay={0.05}>
        <div className="mt-8 flex items-start gap-4 rounded-3xl border border-coral/25 bg-gradient-to-br from-coral/[0.1] to-transparent p-6 md:p-7">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-coral/15 text-coral">
            <Check size={20} strokeWidth={3} />
          </span>
          <div>
            <h3 className="font-display text-xl font-medium text-ink">You're all set</h3>
            <p className="mt-1.5 leading-relaxed text-muted">
              Claude Code is installed and knows your project. Try asking it to fix a bug, write a
              test, or explain a file — just type what you want in plain English.
            </p>
          </div>
        </div>
      </Reveal>
    </div>
  )
}
