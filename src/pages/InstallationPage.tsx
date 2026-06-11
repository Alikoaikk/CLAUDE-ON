import { motion } from 'motion/react'
import { CheckCircle2, Info } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import CodeBlock from '../components/ui/CodeBlock'
import { installation } from '../data/subpages'

function Note({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line bg-white/[0.03] px-4 py-3.5 text-sm leading-relaxed text-muted">
      <Info size={16} className="mt-0.5 shrink-0 text-faint" />
      <span>{children}</span>
    </div>
  )
}

interface StepCardProps {
  badge: string
  title: string
  tone: 'orange' | 'green' | 'blue'
  children?: React.ReactNode
}

const tones = {
  orange: 'border-coral/30 bg-coral/[0.06]',
  green: 'border-green-400/25 bg-green-400/[0.05]',
  blue: 'border-blue-400/25 bg-blue-400/[0.05]',
}

function StepCard({ badge, title, tone, children }: StepCardProps) {
  return (
    <div className={`rounded-3xl border p-7 md:p-8 ${tones[tone]}`}>
      <div className="flex items-center gap-4">
        <motion.span
          initial={{ scale: 0, rotate: -30 }}
          whileInView={{ scale: 1, rotate: 0 }}
          viewport={{ once: true }}
          transition={{ type: 'spring', stiffness: 260, damping: 14 }}
          className="text-3xl"
        >
          {badge}
        </motion.span>
        <h3 className="font-display text-2xl font-medium text-ink italic">{title}</h3>
      </div>
      {children && <div className="mt-7 space-y-6">{children}</div>}
    </div>
  )
}

export default function InstallationPage() {
  return (
    <SubpageLayout
      icon={installation.icon}
      title={installation.title}
      status={installation.status}
      notionUrl={installation.notionUrl}
      crumbs={[
        { label: 'Claude-ON', to: '/' },
        { label: 'Claude code', to: '/claude-code' },
      ]}
    >
      {/* before you begin */}
      <Reveal>
        <div className="glass rounded-3xl p-8">
          <h2 className="font-display text-3xl font-medium text-ink">
            <span className="text-coral">—</span> {installation.before.heading}
          </h2>
          <p className="mt-4 text-muted">{installation.before.lead}</p>
          <ul className="mt-5 space-y-3">
            {installation.before.items.map((item, i) => (
              <motion.li
                key={item}
                initial={{ opacity: 0, x: -18 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.45 }}
                className="flex items-start gap-3 text-ink"
              >
                <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-coral" />
                {item}
              </motion.li>
            ))}
          </ul>
        </div>
      </Reveal>

      <Reveal className="mt-20">
        <h2 className="font-display text-4xl font-semibold text-ink">Setup Steps</h2>
      </Reveal>

      {/* breaks out of the 5xl column on large screens so the step cards get full room */}
      <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-2 xl:-mx-24 2xl:-mx-44">
        {/* step 1 — install */}
        <Reveal>
          <StepCard badge={installation.install.badge} title={installation.install.title} tone="orange">
            {installation.install.methods.map((m) => (
              <div key={m.label}>
                <h4 className="mb-3 font-semibold text-ink">{m.label}</h4>
                <CodeBlock code={m.code} lang={m.lang} />
              </div>
            ))}
            <Note>{installation.install.nativeNote}</Note>
            <div className="border-t border-line pt-6">
              <h4 className="mb-3 font-semibold text-ink">{installation.install.homebrew.label}</h4>
              <CodeBlock code={installation.install.homebrew.code} lang={installation.install.homebrew.lang} />
            </div>
            <Note>
              <strong>Homebrew installations do not auto-update.</strong> Run{' '}
              <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs text-peach">brew upgrade claude-code</code>{' '}
              or{' '}
              <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs text-peach">brew upgrade claude-code@latest</code>{' '}
              depending on which cask you installed, to get the latest features and security fixes.
            </Note>
          </StepCard>
        </Reveal>

        <div className="space-y-8">
          {/* step 2 — log in */}
          <Reveal delay={0.1}>
            <StepCard badge={installation.login.badge} title={installation.login.title} tone="green">
              <div>
                <h4 className="mb-3 font-semibold text-ink">{installation.login.runLabel}</h4>
                <CodeBlock code={installation.login.runCode} />
              </div>
              <Note>
                For Claude subscription or Console accounts, follow the prompts to complete
                authentication in your browser. To switch accounts later or re-authenticate, type{' '}
                <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-xs font-semibold text-red-400">/login</code>{' '}
                inside the running session:
              </Note>
              <CodeBlock code={installation.login.loginCode} />
            </StepCard>
          </Reveal>

          {/* step 3 — first session */}
          <Reveal delay={0.2}>
            <StepCard badge={installation.firstSession.badge} title={installation.firstSession.title} tone="blue">
              <p className="font-mono text-2xl text-faint">{installation.firstSession.note}</p>
            </StepCard>
          </Reveal>
        </div>
      </div>
    </SubpageLayout>
  )
}
