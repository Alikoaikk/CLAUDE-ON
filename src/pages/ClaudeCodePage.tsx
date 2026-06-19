import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, Terminal } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import StatusPill from '../components/ui/StatusPill'
import TiltCard from '../components/ui/TiltCard'
import { claudeCode, codeSections } from '../data/subpages'

export default function ClaudeCodePage() {
  return (
    <SubpageLayout
      icon={claudeCode.icon}
      title={claudeCode.title}
      status={claudeCode.status}
      notionUrl={claudeCode.notionUrl}
      crumbs={[{ label: 'Claude-ON', to: '/' }]}
    >
      {/* intro + capabilities */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
        <Reveal className="lg:col-span-2">
          <div className="glass h-full rounded-3xl p-8">
            <Terminal className="text-coral" size={26} />
            <p className="mt-5 text-lg leading-relaxed text-ink">
              <strong>Claude Code</strong> is a command-line tool that lets you use Claude's AI
              capabilities directly in your terminal to help with coding tasks.
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.12} className="lg:col-span-3">
          <div className="glass h-full rounded-3xl p-8">
            <ul className="space-y-3">
              {claudeCode.capabilities.map((cap, i) => (
                <motion.li
                  key={cap}
                  initial={{ opacity: 0, x: -16 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.08, duration: 0.45 }}
                  className="flex items-center gap-3 text-muted"
                >
                  <span className="font-mono text-xs text-coral">▸</span>
                  {cap}
                </motion.li>
              ))}
            </ul>
            <p className="mt-6 border-t border-line pt-5 text-sm text-faint italic">
              {claudeCode.capabilitiesOutro}
            </p>
          </div>
        </Reveal>
      </div>

      {/* what you'll learn — sections grid */}
      <Reveal className="mt-24">
        <p className="mb-3 font-mono text-xs tracking-[0.35em] text-coral uppercase">curriculum</p>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="font-display text-4xl font-medium tracking-tight text-ink md:text-5xl">
            What You'll Learn
          </h2>
          {(() => {
            const total = codeSections.length
            const ready = codeSections.filter((s) => s.blocks.length).length
            const pct = Math.round((ready / total) * 100)
            return (
              <div className="w-full sm:w-60">
                <div className="mb-2 flex items-center justify-between font-mono text-xs text-faint">
                  <span>{ready} of {total} sections ready</span>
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
            )
          })()}
        </div>
        <p className="mt-5 max-w-prose leading-relaxed text-muted">
          Work through it top to bottom, or jump to whatever you need. Each card opens its own page —
          start with <span className="text-ink">Installation &amp; Init</span> if you're new.
        </p>
      </Reveal>

      <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2">
        {codeSections.map((s, i) => {
          const hasPage = Boolean(s.notionUrl)
          const inner = (
            <div className="glass relative flex h-full flex-col rounded-2xl p-7 transition-colors duration-300 hover:border-coral/40">
              <div className="flex items-start justify-between">
                <span className="text-3xl">{s.icon}</span>
                <span className="font-mono text-xs text-faint">{String(s.n).padStart(2, '0')}</span>
              </div>
              <h3 className="mt-4 font-display text-xl font-medium text-ink">{s.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{s.description}</p>
              <div className="mt-auto flex items-center justify-between pt-6">
                {s.status ? (
                  <StatusPill status={s.status} />
                ) : (
                  <span className="font-mono text-[10px] tracking-widest text-faint uppercase">
                    table entry — no page yet
                  </span>
                )}
                {hasPage && (
                  <span className="text-faint transition-all duration-300 group-hover:translate-x-1 group-hover:text-coral">
                    <ArrowRight size={17} />
                  </span>
                )}
              </div>
            </div>
          )

          return (
            <motion.div
              key={s.n}
              initial={{ opacity: 0, y: 36 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ type: 'spring', stiffness: 130, damping: 18, delay: (i % 2) * 0.08 }}
            >
              {hasPage ? (
                <TiltCard className="group h-full">
                  <Link to={`/claude-code/${s.slug}`} className="block h-full">
                    {inner}
                  </Link>
                </TiltCard>
              ) : (
                <div className="h-full opacity-75">{inner}</div>
              )}
            </motion.div>
          )
        })}
      </div>
    </SubpageLayout>
  )
}
