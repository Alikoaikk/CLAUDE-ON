import type { ReactNode } from 'react'
import {
  Terminal,
  KeyRound,
  FileCog,
  FolderTree,
  Workflow,
  Rocket,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import Reveal from './ui/Reveal'
import CodeBlock from './ui/CodeBlock'
import type { TocItem } from './NotionBlocks'

/* The Installation & Init section is curated here in code (not from generated.json)
   so it keeps a clean, non-redundant flow: Install → Init → CLAUDE.md → Configure
   → Auth → Advanced. The real commands and CLAUDE.md examples are preserved from
   the Notion page; the informal filler is dropped. */

export const installInitToc: TocItem[] = [
  { id: 'prerequisites', label: 'Before you begin', level: 1 },
  { id: 'install', label: 'Install Claude Code', level: 1 },
  { id: 'init', label: 'Initialize with /init', level: 1 },
  { id: 'claude-md', label: 'Writing CLAUDE.md', level: 1 },
  { id: 'configure', label: 'Configure (.claude/)', level: 1 },
  { id: 'auth', label: 'Authentication', level: 1 },
  { id: 'workflows', label: 'Advanced workflows', level: 1 },
]

/* ---------- small primitives ---------- */

function Mono({ children }: { children: ReactNode }) {
  return <code className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.85em] text-peach">{children}</code>
}

function SectionHead({ id, icon, eyebrow, title }: { id: string; icon: ReactNode; eyebrow: string; title: string }) {
  return (
    <div id={id} className="scroll-mt-28 pt-10">
      <div className="flex items-center gap-3">
        <span className="h-2 w-2 rounded-full bg-coral shadow-[0_0_12px_rgba(217,119,87,0.7)]" />
        <span className="h-px flex-1 bg-gradient-to-r from-coral/50 to-transparent" />
      </div>
      <p className="mt-4 font-mono text-[11px] tracking-[0.3em] text-coral uppercase">{eyebrow}</p>
      <h2 className="mt-2 flex items-center gap-3 font-display text-4xl font-semibold tracking-tight text-ink md:text-5xl">
        <span className="text-coral">{icon}</span>
        {title}
      </h2>
    </div>
  )
}

function Note({ children, warn = false }: { children: ReactNode; warn?: boolean }) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border px-5 py-4 text-sm leading-relaxed ${
        warn ? 'border-amber-500/25 bg-amber-500/[0.06] text-amber-100/90' : 'border-coral/20 bg-coral/[0.05] text-muted'
      }`}
    >
      <AlertTriangle size={16} className={`mt-0.5 shrink-0 ${warn ? 'text-amber-400' : 'text-coral'}`} />
      <p className="whitespace-pre-line">{children}</p>
    </div>
  )
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[640px] text-left text-[15px] leading-relaxed">
        <thead>
          <tr className="border-b border-line bg-white/[0.03] font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
            {head.map((h) => (
              <th key={h} className="px-4 py-3 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} className="border-b border-line/60 transition-colors last:border-0 hover:bg-coral/[0.06]">
              {row.map((cell, ci) => (
                <td key={ci} className={`px-4 py-3.5 align-top ${ci === 0 ? 'font-medium text-ink' : 'text-muted'}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DefList({ items }: { items: { term: ReactNode; desc: ReactNode }[] }) {
  return (
    <ul className="grid gap-3">
      {items.map((it, i) => (
        <li
          key={i}
          className="flex flex-col gap-1 rounded-xl border border-line bg-white/[0.02] px-5 py-4 sm:flex-row sm:items-baseline sm:gap-4"
        >
          <span className="min-w-0 shrink-0 font-medium break-words text-ink sm:w-56">{it.term}</span>
          <span className="text-sm leading-relaxed text-muted">{it.desc}</span>
        </li>
      ))}
    </ul>
  )
}

/** A full-width numbered setup step. */
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="glass rounded-2xl p-6 md:p-8">
      <div className="flex items-center gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-coral to-peach font-mono text-lg font-semibold text-bg shadow-[0_6px_18px_rgba(217,119,87,0.4)]">
          {n}
        </span>
        <h3 className="font-display text-2xl font-medium text-ink md:text-3xl">{title}</h3>
      </div>
      <div className="mt-6 space-y-5">{children}</div>
    </div>
  )
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 font-mono text-[11px] tracking-[0.2em] text-faint uppercase">{label}</p>
      {children}
    </div>
  )
}

/* ---------- the page ---------- */

export default function InstallationInitPage() {
  return (
    <div className="space-y-8">
      {/* ---------------- Before you begin ---------------- */}
      <Reveal>
        <SectionHead id="prerequisites" icon={<CheckCircle2 size={28} />} eyebrow="step 0" title="Before you begin" />
      </Reveal>
      <Reveal>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { t: 'A terminal', d: 'Any shell — macOS Terminal, Linux, or Windows (PowerShell / WSL).' },
            { t: 'A code project', d: 'An existing repository or folder you want to work in.' },
            { t: 'A Claude plan', d: 'A subscription (Pro, Max, Team, Enterprise) or an Anthropic Console account.' },
          ].map((c) => (
            <div key={c.t} className="rounded-2xl border border-line bg-white/[0.02] p-5">
              <p className="font-display text-lg text-ink">{c.t}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{c.d}</p>
            </div>
          ))}
        </div>
      </Reveal>

      {/* ---------------- Install ---------------- */}
      <Reveal>
        <SectionHead id="install" icon={<Terminal size={28} />} eyebrow="setup" title="Install Claude Code" />
      </Reveal>
      <Reveal>
        <p className="max-w-3xl leading-relaxed text-muted">
          The native installer is recommended — it's self-contained, needs no Node.js, and updates
          itself in the background. Pick the command for your platform, then log in and open your
          first session.
        </p>
      </Reveal>

      <Reveal>
        <Step n={1} title="Install Claude Code">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Labeled label="macOS · Linux · WSL">
              <CodeBlock lang="bash" code="curl -fsSL https://claude.ai/install.sh | bash" />
            </Labeled>
            <Labeled label="Windows · PowerShell">
              <CodeBlock lang="powershell" code="irm https://claude.ai/install.ps1 | iex" />
            </Labeled>
            <Labeled label="Windows · CMD">
              <CodeBlock
                lang="bat"
                code="curl -fsSL https://claude.ai/install.cmd -o install.cmd && install.cmd && del install.cmd"
              />
            </Labeled>
            <Labeled label="Homebrew (macOS)">
              <CodeBlock lang="bash" code="brew install --cask claude-code" />
            </Labeled>
          </div>
          <Note>
            Native installs auto-update in the background. Homebrew installs do not — run{' '}
            <Mono>brew upgrade claude-code</Mono> yourself. Check an install any time with{' '}
            <Mono>claude doctor</Mono>.
          </Note>
        </Step>
      </Reveal>

      <Reveal>
        <Step n={2} title="Log in to your account">
          <Labeled label="Start Claude Code">
            <CodeBlock lang="bash" code="claude" />
          </Labeled>
          <p className="leading-relaxed text-muted">
            On first launch you'll be prompted to authenticate. To switch accounts or re-authenticate
            later, run <Mono>/login</Mono> inside the session.
          </p>
          <CodeBlock lang="bash" code="/login" />
        </Step>
      </Reveal>

      <Reveal>
        <Step n={3} title="Start your first session">
          <Labeled label="Open Claude Code in your project">
            <CodeBlock lang="bash" code={'cd /path/to/your/project\nclaude'} />
          </Labeled>
          <p className="leading-relaxed text-muted">
            You'll see the prompt with the version, current model, and working directory. From there:
          </p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Labeled label="See available commands">
              <CodeBlock lang="text" code="/help" />
            </Labeled>
            <Labeled label="Continue a previous conversation">
              <CodeBlock lang="text" code="/resume" />
            </Labeled>
          </div>
        </Step>
      </Reveal>

      {/* ---------------- Initialize ---------------- */}
      <Reveal>
        <SectionHead id="init" icon={<Rocket size={28} />} eyebrow="onboarding" title="Initialize with /init" />
      </Reveal>
      <Reveal>
        <p className="max-w-3xl leading-relaxed text-muted">
          <Mono>/init</Mono> gives Claude a persistent understanding of your project. Run it once and
          it scans the repository, then writes a <Mono>CLAUDE.md</Mono> at the root — a brief Claude
          loads into context at the start of every session.
        </p>
      </Reveal>
      <Reveal>
        <CodeBlock lang="bash" code="/init" />
      </Reveal>
      <Reveal>
        <div className="rounded-2xl border border-line bg-white/[0.02] p-6">
          <p className="mb-4 font-display text-lg text-ink">What it analyzes</p>
          <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
            {[
              'Programming languages',
              'Frameworks & libraries',
              'Build commands',
              'Test commands',
              'Project structure',
              'Existing documentation',
              'Development workflows',
            ].map((t) => (
              <div key={t} className="flex items-center gap-2.5 text-muted">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-coral/70" />
                {t}
              </div>
            ))}
          </div>
        </div>
      </Reveal>
      <Reveal>
        <Note warn>
          The biggest mistake is treating <Mono>CLAUDE.md</Mono> as throwaway boilerplate you generate
          once and forget. It's a living brief — the more deliberately you curate it, the better Claude
          performs. Refine it as you go.
        </Note>
      </Reveal>

      {/* ---------------- Writing CLAUDE.md ---------------- */}
      <Reveal>
        <SectionHead id="claude-md" icon={<FileCog size={28} />} eyebrow="memory" title="Writing a great CLAUDE.md" />
      </Reveal>
      <Reveal>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.05] p-5">
            <p className="mb-3 font-mono text-xs tracking-[0.2em] text-emerald-300/90 uppercase">Do include</p>
            <ul className="space-y-2 text-sm leading-relaxed text-muted">
              <li>• Build / test / lint commands</li>
              <li>• Code style & naming conventions</li>
              <li>• Architecture boundaries — where logic lives</li>
              <li>• Repo etiquette — branch naming, PR rules</li>
              <li>• Gotchas, warnings, and a map of key files</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.05] p-5">
            <p className="mb-3 font-mono text-xs tracking-[0.2em] text-red-300/90 uppercase">Don't</p>
            <ul className="space-y-2 text-sm leading-relaxed text-muted">
              <li>• Dump the whole codebase into it</li>
              <li>• Restate the obvious</li>
              <li>• Let it sprawl — bloat dilutes signal</li>
              <li>• Treat it as write-once</li>
            </ul>
          </div>
        </div>
      </Reveal>
      <Reveal>
        <p className="leading-relaxed text-muted">
          Write concrete rules and Claude generates code that follows them. Two real examples:
        </p>
      </Reveal>
      <Reveal>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <Labeled label="Project conventions">
            <CodeBlock
              lang="markdown"
              code={`# Coding Standards

- Use camelCase variables.
- Use PascalCase for React components.
- Prefer functional components.
- Avoid class-based React components.
- Use TypeScript strict mode.`}
            />
          </Labeled>
          <Labeled label="Architecture rules">
            <CodeBlock
              lang="markdown"
              code={`# Architecture

- All business logic must live in services/.
- Controllers should only handle HTTP requests.
- Database access must go through repositories.
- Never call the database directly from controllers.`}
            />
          </Labeled>
        </div>
      </Reveal>
      <Reveal>
        <p className="font-display text-lg text-ink">Memory hierarchy</p>
      </Reveal>
      <Reveal>
        <Table
          head={['File', 'Scope', 'Commit it?']}
          rows={[
            ['Enterprise policy', 'Org-wide rules, managed by IT', 'Managed centrally'],
            [<Mono>./CLAUDE.md</Mono>, 'Project memory, shared with the team', 'Yes — check it in'],
            [<Mono>./CLAUDE.local.md</Mono>, 'Project memory, just for you', 'No — prefer imports'],
            [<Mono>~/.claude/CLAUDE.md</Mono>, 'Your preferences across every project', 'Personal'],
            [<>Subdir <Mono>CLAUDE.md</Mono></>, 'Loaded on demand in that folder', 'Yes'],
          ]}
        />
      </Reveal>
      <Reveal>
        <DefList
          items={[
            { term: <Mono>@path/to/file</Mono>, desc: <>Import another file into memory — e.g. <Mono>@README.md</Mono> — to keep CLAUDE.md lean.</> },
            { term: <Mono># your note</Mono>, desc: 'Start a prompt with # to append a memory on the fly, mid-session.' },
            { term: <Mono>/memory</Mono>, desc: 'Open the active memory files for editing.' },
          ]}
        />
      </Reveal>

      {/* ---------------- Configure ---------------- */}
      <Reveal>
        <SectionHead id="configure" icon={<FolderTree size={28} />} eyebrow="structure" title="Configure your project" />
      </Reveal>
      <Reveal>
        <p className="max-w-3xl leading-relaxed text-muted">
          Beyond <Mono>CLAUDE.md</Mono>, a mature project carries a <Mono>.claude/</Mono> folder that
          turns Claude Code from a chat box into a configured teammate:
        </p>
      </Reveal>
      <Reveal>
        <DefList
          items={[
            { term: <Mono>.claude/settings.json</Mono>, desc: 'Shared team config — tool permissions (allow / deny), environment, default model.' },
            { term: <Mono>.claude/settings.local.json</Mono>, desc: 'Your personal overrides, gitignored.' },
            { term: <Mono>.claude/commands/*.md</Mono>, desc: <>Custom slash commands — the <Mono>/godmode</Mono>, <Mono>/pitch</Mono>, <Mono>/scout</Mono> style shortcuts.</> },
            { term: <Mono>.claude/agents/*.md</Mono>, desc: 'Project subagents, each with its own prompt and tool access.' },
            { term: <><Mono>.mcp.json</Mono> · <Mono>claude mcp add</Mono></>, desc: 'Wire up MCP servers — databases, browsers, external APIs.' },
            { term: <>Hooks <span className="text-faint">(in settings)</span></>, desc: 'Shell commands that fire on events — pre/post tool, on stop — for lint, format, or notifications.' },
          ]}
        />
      </Reveal>

      {/* ---------------- Authentication ---------------- */}
      <Reveal>
        <SectionHead id="auth" icon={<KeyRound size={28} />} eyebrow="access" title="Authentication & providers" />
      </Reveal>
      <Reveal>
        <p className="max-w-3xl leading-relaxed text-muted">
          Beyond a personal subscription, Claude Code can run against the Anthropic API or your cloud
          provider — useful for CI and enterprises. Pick per environment with <Mono>/login</Mono> or
          environment variables.
        </p>
      </Reveal>
      <Reveal>
        <Table
          head={['Method', 'How', 'Use when']}
          rows={[
            ['Claude subscription', <><Mono>/login</Mono> → browser (Pro, Max, Team, Enterprise)</>, 'Day-to-day individual work'],
            ['Anthropic Console', <>API key via <Mono>/login</Mono>, or <Mono>ANTHROPIC_API_KEY</Mono></>, 'Pay-as-you-go, scripts, CI'],
            ['Amazon Bedrock', <Mono>export CLAUDE_CODE_USE_BEDROCK=1</Mono>, 'Enterprises on AWS'],
            ['Google Vertex AI', <Mono>export CLAUDE_CODE_USE_VERTEX=1</Mono>, 'Enterprises on GCP'],
          ]}
        />
      </Reveal>

      {/* ---------------- Advanced workflows ---------------- */}
      <Reveal>
        <SectionHead id="workflows" icon={<Workflow size={28} />} eyebrow="power use" title="Advanced workflows" />
      </Reveal>
      <Reveal>
        <DefList
          items={[
            { term: <>Headless / CI · <Mono>claude -p</Mono></>, desc: <>Run non-interactively: <Mono>claude -p "fix the failing test"</Mono>. Add <Mono>--output-format json</Mono> to parse results in scripts.</> },
            { term: <Mono>--dangerously-skip-permissions</Mono>, desc: 'Skip permission prompts — only inside isolated sandboxes or CI, never on your main machine.' },
            { term: <>Model & effort · <Mono>/model</Mono></>, desc: <>Switch models (Opus for hard problems, Sonnet for speed). Say <Mono>think</Mono> or <Mono>ultrathink</Mono> to spend more reasoning.</> },
            { term: 'Permissions strategy', desc: 'Pre-approve safe tools in settings so the agent flows without nagging, and explicitly deny destructive ones (force-push, rm -rf).' },
          ]}
        />
      </Reveal>
    </div>
  )
}
