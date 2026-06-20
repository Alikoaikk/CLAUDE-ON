import { Rocket } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import CodeBlock from '../components/ui/CodeBlock'
import ModuleProgressCard from '../components/ModuleProgressCard'
import { claudeCode } from '../data/subpages'

const code = (s: string) => (
  <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.85em] text-peach">{s}</code>
)

/** Starter page for the "init" part — a clean opening explanation. More detail
 *  to be written here later. Curated in code, separate from Installation. */
export default function InitPage() {
  return (
    <SubpageLayout
      icon="🚀"
      title="Initialize your project"
      status="In progress"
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
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-coral to-peach text-bg shadow-[0_6px_18px_rgba(217,119,87,0.4)]">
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

        <Reveal delay={0.1}>
          <p className="mt-10 text-center font-mono text-xs tracking-[0.25em] text-faint uppercase">
            more on this soon
          </p>
        </Reveal>
      </div>
    </SubpageLayout>
  )
}
