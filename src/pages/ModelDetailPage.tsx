import { Link, Navigate, useParams } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import SubpageLayout from '../components/SubpageLayout'
import Reveal from '../components/ui/Reveal'
import CodeBlock from '../components/ui/CodeBlock'
import { MODELS, modelBySlug } from '../data/models'

/* ── Rating bar: label + animated coral fill (0–100) ─────────────────────── */
function RatingBar({ label, value, delay }: { label: string; value: number; delay: number }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-medium text-ink">{label}</span>
        <span className="font-mono text-xs text-faint tabular-nums">{value}</span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-tint-2">
        <motion.div
          initial={{ width: 0 }}
          whileInView={{ width: `${value}%` }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 0.9, delay, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full bg-gradient-to-r from-coral/60 to-coral"
        />
      </div>
    </div>
  )
}

/* ── Prev/next pager card, matching the "next up" card pattern ───────────── */
function PagerCard({
  slug,
  direction,
}: {
  slug: string
  direction: 'prev' | 'next'
}) {
  const profile = modelBySlug(slug)
  if (!profile) return null
  const isNext = direction === 'next'

  return (
    <Link
      to={`/claude-code/models/${profile.slug}`}
      className={`group flex flex-1 items-center gap-4 rounded-2xl border border-line bg-tint-1 p-5 transition-colors duration-200 hover:border-coral/40 hover:bg-coral/[0.05] ${
        isNext ? 'text-right' : ''
      }`}
    >
      {!isNext && (
        <ArrowLeft
          size={20}
          className="shrink-0 text-faint transition-all duration-200 group-hover:-translate-x-0.5 group-hover:text-coral"
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-mono text-[11px] tracking-[0.25em] text-faint uppercase">
          {isNext ? 'next model' : 'previous model'}
        </p>
        <h3 className="mt-1.5 font-display text-lg font-medium text-ink">
          <span aria-hidden className="mr-1.5">
            {profile.icon}
          </span>
          {profile.name}
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-muted">{profile.tagline}</p>
      </div>
      {isNext && (
        <ArrowRight
          size={20}
          className="shrink-0 text-faint transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-coral"
        />
      )}
    </Link>
  )
}

/* ── Spec cell: a small label over a monospace figure ────────────────────── */
function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line bg-tint-1 px-4 py-3">
      <p className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">{label}</p>
      <p className="mt-1.5 font-mono text-sm text-ink tabular-nums">{value}</p>
    </div>
  )
}

/** Detail page for one model in the family (fable / opus / sonnet / haiku):
 *  summary, specs, comparison bars, strengths, best-for list, and how to
 *  switch to it. */
export default function ModelDetailPage() {
  const { model } = useParams()
  const profile = model ? modelBySlug(model) : undefined
  if (!profile) return <Navigate to="/claude-code/models" replace />

  const index = MODELS.findIndex((m) => m.slug === profile.slug)
  const prev = MODELS[index - 1]
  const next = MODELS[index + 1]

  return (
    <SubpageLayout
      icon={profile.icon}
      title={profile.name}
      subtitle={profile.tagline}
      crumbs={[
        { label: 'Claude-ON', to: '/' },
        { label: 'Claude code', to: '/claude-code' },
        { label: 'Models', to: '/claude-code/models' },
      ]}
    >
      <div className="mx-auto max-w-3xl">
        {/* intro */}
        <Reveal>
          <p className="text-lg leading-relaxed text-muted">{profile.summary}</p>
          <span className="mt-4 inline-flex items-center rounded-full bg-tint-2 px-3 py-1 font-mono text-xs text-code">
            {profile.modelId}
          </span>
        </Reveal>

        {/* spec strip */}
        <Reveal delay={0.05}>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Spec label="context" value={profile.contextWindow} />
            <Spec label="max output" value={profile.maxOutput} />
            <Spec label="input / MTok" value={`$${profile.pricing.inputPerMTok}`} />
            <Spec label="output / MTok" value={`$${profile.pricing.outputPerMTok}`} />
            <Spec label="latency" value={profile.latency} />
          </div>
        </Reveal>

        {/* comparison bars */}
        <Reveal delay={0.05}>
          <div className="card mt-12 rounded-3xl p-6 md:p-8">
            <p className="mb-6 font-mono text-[11px] tracking-[0.3em] text-coral uppercase">
              at a glance
            </p>
            <div className="space-y-5">
              <RatingBar label="Capability" value={profile.ratings.capability} delay={0} />
              <RatingBar label="Speed" value={profile.ratings.speed} delay={0.1} />
              <RatingBar label="Cost-efficiency" value={profile.ratings.cost} delay={0.2} />
            </div>
          </div>
        </Reveal>

        {/* strengths */}
        <Reveal delay={0.05}>
          <div className="mt-12">
            <h3 className="font-display text-2xl font-medium text-ink">Strengths</h3>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {profile.strengths.map((strength) => (
                <div
                  key={strength}
                  className="flex gap-3 rounded-2xl border border-line bg-tint-1 p-4"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-coral/15 text-coral">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  <span className="text-sm leading-relaxed text-muted">{strength}</span>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        {/* best for */}
        <Reveal delay={0.05}>
          <div className="mt-12">
            <h3 className="font-display text-2xl font-medium text-ink">Best for</h3>
            <div className="mt-5 flex flex-wrap gap-2.5">
              {profile.bestFor.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-line bg-tint-1 px-4 py-2 text-sm text-muted"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </Reveal>

        {/* when to choose it */}
        <Reveal delay={0.05}>
          <div className="mt-12 rounded-3xl border border-coral/30 bg-coral/[0.07] p-6">
            <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
              when to choose it
            </p>
            <p className="mt-3 leading-relaxed text-ink">{profile.chooseWhen}</p>
          </div>
        </Reveal>

        {/* switch to it */}
        <Reveal delay={0.05}>
          <div className="mt-12">
            <h3 className="font-display text-2xl font-medium text-ink">Switch to it</h3>
            <p className="mt-3 leading-relaxed text-muted">
              Inside a Claude Code session, one command changes the model for the rest of the
              conversation.
            </p>
            <div className="mt-4">
              <CodeBlock lang="bash" code={profile.switchCommand} />
            </div>
          </div>
        </Reveal>

        {/* prev/next model pager */}
        {(prev || next) && (
          <Reveal delay={0.05}>
            <div className="mt-14 flex flex-col gap-4 border-t border-line pt-8 sm:flex-row">
              {prev && <PagerCard slug={prev.slug} direction="prev" />}
              {next && <PagerCard slug={next.slug} direction="next" />}
            </div>
          </Reveal>
        )}
      </div>
    </SubpageLayout>
  )
}
