import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, MoveRight } from 'lucide-react'
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion,
  type MotionValue,
} from 'motion/react'
import { MODELS, type ModelProfile } from '../data/models'
import { progressModuleById } from '../data/claudeCodeProgress'
import { useProgress } from '../context/ProgressContext'
import Reveal from './ui/Reveal'
import CodeBlock from './ui/CodeBlock'
import ProgressToggle from './ui/ProgressToggle'

/* Code-curated overview for the Claude Code → Models lesson. The Notion
   "Models" section is still empty, so — like Installation and Init — this page
   is managed in code. Model copy lives in src/data/models.ts, shared with the
   per-model detail pages.

   The centerpiece is a horizontal panorama: the page pins and vertical scroll
   drives the camera sideways through one full-width panel per model. Each
   panel carries its own visual motif and a set of vertical stat gauges that
   fill (and numbers that count) as its panel slides into center frame.

   All scroll-linked `useTransform` input ranges MUST stay inside [0,1] and be
   monotonic — Motion delegates these to the native ScrollTimeline API, which
   rejects out-of-range or non-monotonic keyframe offsets and crashes the
   page render. */

const PROGRESS_MODULE_ID = 'models'

/* ── horizontal panorama ─────────────────────────────────────────────────── */

/* Scroll-height per model, in viewport-heights (total wrapper height). */
const PANEL_VH = 120

/* Panel i sits center-frame when journey progress equals i / (count - 1). */
const panelCenter = (index: number, count: number) => index / (count - 1)

/* Bell-shaped "how centered is this panel" signal, offsets clamped to [0,1]. */
function usePanelFocus(progress: MotionValue<number>, index: number, count: number) {
  const c = panelCenter(index, count)
  const w = 0.35 / (count - 1) // half-width of the focus window, in progress units
  const lo = Math.max(0, c - w)
  const hi = Math.min(1, c + w)
  const range = c <= 0 ? [c, hi] : c >= 1 ? [lo, c] : [lo, c, hi]
  const values = c <= 0 ? [1, 0] : c >= 1 ? [0, 1] : [0, 1, 0]
  return useTransform(progress, range, values)
}

/* A vertical gauge: a column that fills bottom-up while its number counts. */
function StatGauge({
  focus,
  label,
  value,
}: {
  focus: MotionValue<number>
  label: string
  value: number
}) {
  const fill = useTransform(focus, (v) => `${Math.round(v * value)}%`)
  const counted = useTransform(focus, (v) => Math.round(v * value))
  return (
    <div className="flex flex-col items-center gap-3">
      <motion.span className="font-display text-2xl font-semibold text-ink tabular-nums md:text-3xl">
        {counted}
      </motion.span>
      <div className="flex h-36 w-10 items-end overflow-hidden rounded-full bg-tint-2 ring-1 ring-line md:h-44 md:w-12">
        <motion.span
          style={{ height: fill }}
          className="block w-full rounded-full bg-gradient-to-t from-coral to-peach"
        />
      </div>
      <span className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">{label}</span>
    </div>
  )
}

/* Per-model motif drawn behind the panel content. Static shapes with a light
   parallax nudge from the focus signal — the big motion is the camera itself. */
function PanelMotif({ slug, focus }: { slug: string; focus: MotionValue<number> }) {
  // hooks created unconditionally so hook order stays stable across models
  const ringScale = useTransform(focus, [0, 1], [0.9, 1.05])
  const tilt = useTransform(focus, [0, 1], [-6, 0])
  const dash = useTransform(focus, [0, 1], ['-120px 0px', '0px 0px'])

  if (slug === 'opus') {
    // deep thought — concentric rings gathering around the stats
    return (
      <motion.div aria-hidden style={{ scale: ringScale }} className="absolute inset-0">
        {[30, 48, 66].map((s) => (
          <span
            key={s}
            className="absolute top-1/2 left-[72%] -translate-x-1/2 -translate-y-1/2 rounded-full border border-coral/12"
            style={{ width: `${s}vmin`, height: `${s}vmin` }}
          />
        ))}
        <span className="absolute top-1/2 left-[72%] h-[26vmin] w-[26vmin] -translate-x-1/2 -translate-y-1/2 rounded-full bg-coral/[0.07] blur-3xl" />
      </motion.div>
    )
  }

  if (slug === 'sonnet') {
    // equilibrium — a level beam settling flat as the panel centers
    return (
      <div aria-hidden className="absolute inset-0">
        <motion.span
          style={{ rotate: tilt }}
          className="absolute inset-x-[8%] top-1/2 h-px bg-gradient-to-r from-transparent via-coral/35 to-transparent"
        />
        <span className="absolute top-[18%] right-[12%] h-[22vmin] w-[22vmin] rounded-full bg-peach/[0.08] blur-3xl" />
        <span className="absolute bottom-[14%] left-[10%] h-[22vmin] w-[22vmin] rounded-full bg-coral/[0.08] blur-3xl" />
      </div>
    )
  }

  // haiku — velocity: dashed speed lines streaking into place
  return (
    <div aria-hidden className="absolute inset-0">
      {['22%', '50%', '78%'].map((top, i) => (
        <motion.span
          key={top}
          style={{ top, backgroundPosition: dash }}
          className={`absolute inset-x-[6%] h-px bg-[repeating-linear-gradient(90deg,var(--color-coral)_0px,var(--color-coral)_28px,transparent_28px,transparent_56px)] ${
            i === 1 ? 'opacity-25' : 'opacity-15'
          }`}
        />
      ))}
    </div>
  )
}

/* One viewport-wide panel in the panorama. */
function ModelPanel({
  model,
  index,
  count,
  progress,
}: {
  model: ModelProfile
  index: number
  count: number
  progress: MotionValue<number>
}) {
  const focus = usePanelFocus(progress, index, count)
  const contentOpacity = useTransform(focus, [0, 1], [0.35, 1])
  const contentScale = useTransform(focus, [0, 1], [0.95, 1])

  return (
    <div className="relative flex h-full w-screen shrink-0 items-center">
      <PanelMotif slug={model.slug} focus={focus} />

      {/* oversized index numeral anchoring the panel */}
      <span
        aria-hidden
        className="outline-text pointer-events-none absolute bottom-[4vh] left-[4vw] font-display text-[26vh] leading-none font-semibold opacity-50 select-none"
      >
        {String(index + 1).padStart(2, '0')}
      </span>

      <motion.div
        style={{ opacity: contentOpacity, scale: contentScale }}
        className="relative z-10 mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-10 px-8 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16 md:px-12"
      >
        {/* left: identity + copy */}
        <div>
          <div className="flex items-center gap-4">
            <span
              aria-hidden
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-elevated text-2xl ring-1 ring-line"
            >
              {model.icon}
            </span>
            <div>
              <h3 className="font-display text-3xl font-semibold tracking-tight text-ink md:text-4xl">
                {model.name}
              </h3>
              <p className="font-mono text-[11px] tracking-[0.3em] text-coral uppercase">
                {model.tagline}
              </p>
            </div>
          </div>

          <p className="mt-6 max-w-md leading-relaxed text-muted">{model.summary}</p>
          <p className="mt-4 max-w-md border-l-2 border-coral/40 pl-4 text-sm leading-relaxed text-faint">
            {model.chooseWhen}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-tint-2 px-3 py-1 font-mono text-[11px] text-code">
              {model.modelId}
            </span>
            <Link
              to={`/claude-code/models/${model.slug}`}
              className="group inline-flex items-center gap-1.5 rounded-full border border-coral/40 bg-coral/10 px-4 py-1.5 text-sm font-medium text-coral transition-colors hover:bg-coral/20"
            >
              Explore {model.name}
              <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        {/* right: the numbers as vertical gauges */}
        <div className="flex justify-start gap-6 md:justify-end md:gap-8">
          <StatGauge focus={focus} label="Capability" value={model.ratings.capability} />
          <StatGauge focus={focus} label="Speed" value={model.ratings.speed} />
          <StatGauge focus={focus} label="Cost" value={model.ratings.cost} />
        </div>
      </motion.div>
    </div>
  )
}

/* Bottom rail: a filling track with one stop per model. */
function PanoramaRail({ progress }: { progress: MotionValue<number> }) {
  return (
    <div className="absolute inset-x-0 bottom-7 z-20 mx-auto w-full max-w-md px-8">
      <div className="relative h-px bg-line">
        <motion.span
          style={{ scaleX: progress }}
          className="absolute inset-0 origin-left bg-coral"
        />
        {MODELS.map((model, i) => (
          <span
            key={model.slug}
            className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${panelCenter(i, MODELS.length) * 100}%` }}
          >
            <span className="block h-2 w-2 rounded-full bg-elevated ring-1 ring-line" />
          </span>
        ))}
      </div>
      <div className="mt-3 flex justify-between font-mono text-[10px] tracking-[0.2em] text-faint uppercase">
        {MODELS.map((model) => (
          <span key={model.slug}>{model.name}</span>
        ))}
      </div>
    </div>
  )
}

/* The pinned panorama: a tall scroll region whose progress pans a sticky
   full-viewport stage sideways, one screen-wide panel per model. */
function ModelPanorama() {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const count = MODELS.length
  const x = useTransform(scrollYProgress, [0, 1], ['0vw', `-${(count - 1) * 100}vw`])
  // function transform (not keyframes) so it stays JS-driven instead of being
  // handed to the native ScrollTimeline, which handles this fade unreliably
  const hint = useTransform(scrollYProgress, (v) => Math.max(0, 1 - v / 0.08))

  return (
    <div
      ref={ref}
      className="relative mx-[calc(50%-50vw)] mt-12"
      style={{ height: `${count * PANEL_VH}vh` }}
    >
      <div className="sticky top-0 h-screen overflow-hidden">
        <motion.div style={{ x }} className="flex h-full">
          {MODELS.map((model, i) => (
            <ModelPanel
              key={model.slug}
              model={model}
              index={i}
              count={count}
              progress={scrollYProgress}
            />
          ))}
        </motion.div>

        <PanoramaRail progress={scrollYProgress} />

        {/* scroll hint, fades as the pan begins */}
        <motion.p
          style={{ opacity: hint }}
          className="absolute right-8 bottom-7 z-20 flex items-center gap-2 font-mono text-[11px] tracking-[0.3em] text-faint uppercase"
        >
          scroll to pan <MoveRight size={14} />
        </motion.p>
      </div>
    </div>
  )
}

/* ── static cards — small screens and reduced-motion ─────────────────────── */

function ModelCard({ model, index }: { model: ModelProfile; index: number }) {
  return (
    <Reveal delay={index * 0.06}>
      <Link
        to={`/claude-code/models/${model.slug}`}
        className="card card-hover group block rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-elevated text-2xl ring-1 ring-line"
          >
            {model.icon}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-medium text-ink">{model.name}</h3>
            <p className="text-sm text-muted">{model.tagline}</p>
          </div>
          <ArrowRight size={18} aria-hidden className="shrink-0 text-faint" />
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted">{model.summary}</p>
        <div className="mt-5 grid grid-cols-3 gap-4">
          {(
            [
              ['Capability', model.ratings.capability],
              ['Speed', model.ratings.speed],
              ['Cost', model.ratings.cost],
            ] as const
          ).map(([label, value]) => (
            <div key={label}>
              <span className="font-mono text-[10px] tracking-[0.15em] text-faint uppercase">
                {label}
              </span>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-tint-2">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-coral to-peach"
                  style={{ width: `${value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Link>
    </Reveal>
  )
}

/* ── head to head — direct comparison, one row per dimension ─────────────── */

const DIMENSIONS = [
  { key: 'capability', label: 'Capability', hint: 'how hard a problem it can crack' },
  { key: 'speed', label: 'Speed', hint: 'how fast answers come back' },
  { key: 'cost', label: 'Cost efficiency', hint: 'how far your budget goes' },
] as const

function HeadToHead() {
  return (
    <section className="mt-16">
      <Reveal>
        <h3 className="font-display text-xl font-medium text-ink">Head to head</h3>
        <p className="mt-2 leading-relaxed text-muted">
          Same three models, lined up dimension by dimension.
        </p>
      </Reveal>
      <div className="mt-6 space-y-4">
        {DIMENSIONS.map((dim, di) => (
          <Reveal key={dim.key} delay={di * 0.05}>
            <div className="card rounded-2xl p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h4 className="font-display text-sm font-medium text-ink">{dim.label}</h4>
                <p className="text-xs text-faint">{dim.hint}</p>
              </div>
              <div className="mt-4 space-y-3">
                {MODELS.map((model, mi) => (
                  <div key={model.slug} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-3">
                    <span className="font-mono text-[11px] text-muted">{model.name}</span>
                    <div className="h-2 overflow-hidden rounded-full bg-tint-2">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${model.ratings[dim.key]}%` }}
                        viewport={{ once: true, margin: '-80px' }}
                        transition={{ duration: 0.9, delay: 0.1 + mi * 0.1, ease: [0.22, 1, 0.36, 1] }}
                        className="h-full rounded-full bg-gradient-to-r from-coral to-peach"
                      />
                    </div>
                    <span className="text-right font-mono text-xs text-faint tabular-nums">
                      {model.ratings[dim.key]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

/* ── rule of thumb — three quick reach-for cards ─────────────────────────── */

const RULE_OF_THUMB = [
  { name: 'Sonnet', hint: 'by default', detail: 'Start every session here.' },
  { name: 'Opus', hint: "when it's hard", detail: 'Escalate when Sonnet gets stuck.' },
  { name: 'Haiku', hint: "when it's quick", detail: 'Drop down for small, clear tasks.' },
]

function RuleOfThumb() {
  return (
    <section className="mt-16">
      <Reveal>
        <h3 className="font-display text-xl font-medium text-ink">Rule of thumb</h3>
      </Reveal>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {RULE_OF_THUMB.map((item, i) => (
          <Reveal key={item.name} delay={i * 0.05}>
            <div className="card h-full rounded-2xl p-5">
              <span className="font-mono text-xs text-coral">{String(i + 1).padStart(2, '0')}</span>
              <p className="mt-2 font-display font-medium text-ink">
                {item.name} <span className="font-normal text-faint">{item.hint}</span>
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.detail}</p>
            </div>
          </Reveal>
        ))}
      </div>
    </section>
  )
}

function ProgressRow() {
  const { user, states, setModuleState } = useProgress()
  const module = progressModuleById(PROGRESS_MODULE_ID)
  if (!module) return null

  const state = states[module.id] ?? 'Not started'

  return (
    <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted">Mark this section once you know your way around the models.</p>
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

export default function ModelsPage() {
  const reduceMotion = useReducedMotion()

  return (
    <div className="mx-auto max-w-3xl">
      {/* intro */}
      <Reveal>
        <p className="font-mono text-[11px] tracking-[0.3em] text-coral uppercase">The lineup</p>
        <h2 className="mt-3 font-display text-2xl font-semibold text-ink md:text-3xl">
          Three models. One command away.
        </h2>
        <p className="mt-3 text-lg leading-relaxed text-muted">
          Claude Code can run any model in the Claude family, and you can switch mid-session. Each
          one trades capability, speed, and cost differently — knowing when to reach for which is
          the whole skill.
        </p>
      </Reveal>

      {/* the three models — horizontal panorama on desktop, cards otherwise */}
      {reduceMotion ? (
        <div className="mt-10 space-y-5">
          {MODELS.map((model, i) => (
            <ModelCard key={model.slug} model={model} index={i} />
          ))}
        </div>
      ) : (
        <>
          <div className="hidden md:block">
            <ModelPanorama />
          </div>
          <div className="mt-10 space-y-5 md:hidden">
            {MODELS.map((model, i) => (
              <ModelCard key={model.slug} model={model} index={i} />
            ))}
          </div>
        </>
      )}

      {/* head-to-head comparison */}
      <HeadToHead />

      {/* rule of thumb */}
      <RuleOfThumb />

      {/* switching */}
      <Reveal delay={0.05}>
        <section className="mt-16 card rounded-2xl p-6 sm:p-8">
          <h3 className="font-display text-xl font-medium text-ink">Switching models</h3>
          <p className="mt-2 leading-relaxed text-muted">
            Type <code className="rounded bg-tint-2 px-1.5 py-0.5 font-mono text-[0.85em] text-code">/model</code>{' '}
            followed by a model name to switch mid-session — your conversation carries over.
          </p>
          <div className="mt-4">
            <CodeBlock lang="claude" code="/model sonnet" />
          </div>
          <p className="mt-3 text-sm leading-relaxed text-faint">
            Running <code className="rounded bg-tint-2 px-1.5 py-0.5 font-mono text-[0.9em] text-code">/model</code>{' '}
            on its own opens a picker so you can browse what's available.
          </p>
        </section>
      </Reveal>

      <ProgressRow />
    </div>
  )
}
