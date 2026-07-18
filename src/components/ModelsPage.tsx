import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ArrowLeft, RotateCcw } from 'lucide-react'
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react'
import { LINEUP, modelBySlug, type ModelSpec } from '../data/models'
import { progressModuleById } from '../data/claudeCodeProgress'
import { useProgress } from '../context/ProgressContext'
import Reveal from './ui/Reveal'
import CodeBlock from './ui/CodeBlock'
import ProgressToggle from './ui/ProgressToggle'

/* Claude Code → Models lesson, mirroring the Notion notes: the four-model
   spec lineup, an interactive cost calculator (the "how to calculate" worked
   example), a question-and-answer decision guide, and a reference section on
   the per-model effort dial. Model copy + spec data live in src/data/models.ts,
   shared with the per-model detail pages.

   Animation is whileInView entrances and interactive state transitions only —
   no scroll-linked transforms (Motion delegates those to the native
   ScrollTimeline API, which crashes the page on malformed keyframe offsets). */

const PROGRESS_MODULE_ID = 'models'

const EASE = [0.22, 1, 0.36, 1] as const

/* ── helpers ─────────────────────────────────────────────────────────────── */

const usd = (v: number) =>
  '$' +
  v
    .toFixed(v < 1 ? 3 : 2)
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '')

const tokens = (v: number) => v.toLocaleString('en-US')

/** A number that springs to its new value when it changes. */
function AnimatedUsd({ value }: { value: number }) {
  const reduceMotion = useReducedMotion()
  const spring = useSpring(value, { stiffness: 180, damping: 28 })
  useEffect(() => {
    spring.set(value)
  }, [value, spring])
  const text = useTransform(spring, (v) => usd(Math.max(0, v)))
  if (reduceMotion) return <span>{usd(value)}</span>
  return <motion.span>{text}</motion.span>
}

function Overline({ children }: { children: string }) {
  return (
    <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">{children}</p>
  )
}

/* ── 1 · the lineup — four-model spec comparison ─────────────────────────── */

function LatencyMeter({ level, label }: { level: number; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex items-end gap-[3px]" aria-hidden>
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            style={{ height: `${4 + step * 3}px` }}
            className={`w-[4px] rounded-full ${
              step <= level ? 'bg-coral' : 'bg-tint-2'
            }`}
          />
        ))}
      </span>
      <span className="text-sm text-ink">{label}</span>
    </span>
  )
}

function SpecRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line py-2.5">
      <span className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">{label}</span>
      <span className="text-right text-sm text-ink">{children}</span>
    </div>
  )
}

function LineupCard({ spec, index }: { spec: ModelSpec; index: number }) {
  const routable = modelBySlug(spec.slug)

  return (
    <Reveal delay={index * 0.06} className="h-full">
      <div className="card card-hover relative flex h-full flex-col rounded-2xl p-5 sm:p-6">
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-elevated text-xl ring-1 ring-line"
          >
            {spec.icon}
          </span>
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-ink">{spec.name}</h3>
            <p className="truncate font-mono text-[11px] text-faint">{spec.modelId}</p>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted">{spec.description}</p>

        <div className="mt-5">
          <SpecRow label="Pricing">
            <span className="font-mono text-xs tabular-nums">
              ${spec.pricing.inputPerMTok} in&thinsp;·&thinsp;${spec.pricing.outputPerMTok} out
              <span className="text-faint"> / MTok</span>
            </span>
          </SpecRow>
          <SpecRow label="Latency">
            <LatencyMeter level={spec.latencyLevel} label={spec.latency} />
          </SpecRow>
          <SpecRow label="Context">{spec.contextWindow}</SpecRow>
          <SpecRow label="Max output">{spec.maxOutput}</SpecRow>
        </div>

        <div className="mt-auto pt-5">
          {routable ? (
            <Link
              to={`/claude-code/models/${spec.slug}`}
              className="group inline-flex items-center gap-1.5 rounded-full border border-coral/40 bg-coral/10 px-4 py-1.5 text-sm font-medium text-coral transition-colors hover:bg-coral/20"
            >
              Explore {spec.name}
              <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <span className="inline-flex items-center rounded-full border border-line px-4 py-1.5 font-mono text-[11px] tracking-[0.15em] text-faint uppercase">
              next generation
            </span>
          )}
        </div>
      </div>
    </Reveal>
  )
}

function Lineup() {
  return (
    <section className="mt-14">
      <Reveal>
        <h3 className="font-display text-xl font-medium text-ink">The lineup, side by side</h3>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">
          Four models, one family. Pricing is per million tokens (MTok); latency, context window,
          and max output are the levers each one trades.
        </p>
      </Reveal>
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {LINEUP.map((spec, i) => (
          <LineupCard key={spec.slug} spec={spec} index={i} />
        ))}
      </div>
    </section>
  )
}

/* ── 2 · cost calculator — the "how to calculate" worked example, live ───── */

/* Notion simple cost table order (cheap → expensive) with its use labels. */
const CALC_MODELS = [
  { slug: 'haiku', use: 'Fast, cheap tasks' },
  { slug: 'sonnet', use: 'Daily coding, assistants' },
  { slug: 'opus', use: 'Hard reasoning, large projects' },
] as const

function TokenField({
  id,
  label,
  value,
  max,
  onChange,
}: {
  id: string
  label: string
  value: number
  max: number
  onChange: (v: number) => void
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">
          {label}
        </label>
        <input
          type="number"
          min={0}
          max={max}
          step={500}
          value={value}
          onChange={(e) => onChange(Math.max(0, Math.min(max, Number(e.target.value) || 0)))}
          aria-label={`${label} (number)`}
          className="w-28 rounded-lg border border-line bg-tint-1 px-2.5 py-1 text-right font-mono text-sm text-ink tabular-nums focus:border-coral/50 focus:outline-none"
        />
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={500}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 block w-full accent-coral"
      />
    </div>
  )
}

function CostCalculator() {
  const [inTok, setInTok] = useState(10_000)
  const [outTok, setOutTok] = useState(3_000)

  return (
    <section className="mt-16">
      <Reveal>
        <Overline>what it costs</Overline>
        <h3 className="mt-3 font-display text-xl font-medium text-ink">
          Do the math before the model does
        </h3>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">
          Cost is simple arithmetic: <span className="text-ink">tokens ÷ 1,000,000 × price</span>,
          once for input and once for output. Drag the sliders and watch a request get priced across
          the family — it starts on the worked example from the notes: {tokens(10_000)} input +{' '}
          {tokens(3_000)} output tokens.
        </p>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="card mt-6 rounded-2xl p-5 sm:p-7 lg:grid lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:gap-10">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-10 lg:grid-cols-1 lg:content-start lg:gap-8">
            <TokenField id="calc-in" label="Input tokens" value={inTok} max={200_000} onChange={setInTok} />
            <TokenField id="calc-out" label="Output tokens" value={outTok} max={64_000} onChange={setOutTok} />
          </div>

          <div className="mt-7 space-y-3 lg:mt-0">
            {CALC_MODELS.map(({ slug, use }) => {
              const model = modelBySlug(slug)
              if (!model) return null
              const inCost = (inTok / 1_000_000) * model.pricing.inputPerMTok
              const outCost = (outTok / 1_000_000) * model.pricing.outputPerMTok
              return (
                <div
                  key={slug}
                  className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-tint-1 p-4 sm:grid-cols-[8.5rem_1fr_auto]"
                >
                  <div className="sm:col-span-1">
                    <p className="font-display text-sm font-medium text-ink">
                      <span aria-hidden className="mr-1.5">{model.icon}</span>
                      {model.name}
                    </p>
                    <p className="mt-0.5 text-xs text-faint">{use}</p>
                  </div>
                  <p className="col-span-2 font-mono text-[11px] leading-relaxed text-muted sm:col-span-1">
                    <span className="inline-block">
                      {tokens(inTok)} ÷ 1M × ${model.pricing.inputPerMTok} ={' '}
                      <span className="text-code">{usd(inCost)}</span>
                      <span className="text-faint"> in</span>
                    </span>{' '}
                    <span className="inline-block">
                      <span className="mr-1.5 text-faint">+</span>
                      {tokens(outTok)} ÷ 1M × ${model.pricing.outputPerMTok} ={' '}
                      <span className="text-code">{usd(outCost)}</span>
                      <span className="text-faint"> out</span>
                    </span>
                  </p>
                  <p className="col-start-2 row-start-1 text-right font-display text-lg font-semibold text-ink tabular-nums sm:col-start-3">
                    <span className="mr-1 text-sm font-normal text-faint">≈</span>
                    <AnimatedUsd value={inCost + outCost} />
                  </p>
                </div>
              )
            })}
          </div>

          <p className="mt-4 text-xs leading-relaxed text-faint lg:col-span-2">
            Same request, three prices — the gap only matters at volume, which is why simple
            high-volume work goes to Haiku and expensive-to-get-wrong work goes to Opus.
          </p>
        </div>
      </Reveal>
    </section>
  )
}

/* ── 3 · decision guide — question & answer stepper ──────────────────────── */

interface GuideOption {
  id: string
  label: string
  models: string[] // slugs into MODELS
  verdict: string // "Haiku", "Sonnet, Opus if stuck", …
  why: string
}

interface GuideGroup {
  id: string
  label: string
  hint: string
  options: GuideOption[]
}

const GUIDE_GROUPS: GuideGroup[] = [
  {
    id: 'everyday',
    label: 'Everyday work',
    hint: 'quick answers, scripts, daily coding',
    options: [
      {
        id: 'quick-answer',
        label: 'A quick answer, summary, or formatting',
        models: ['haiku'],
        verdict: 'Haiku',
        why: 'Fast and cheap — depth is not needed.',
      },
      {
        id: 'simple-script',
        label: 'Writing a simple script',
        models: ['haiku', 'sonnet'],
        verdict: 'Haiku or Sonnet',
        why: 'Depends on complexity — start with Haiku, step up if it struggles.',
      },
      {
        id: 'daily-programming',
        label: 'Daily programming',
        models: ['sonnet'],
        verdict: 'Sonnet',
        why: 'The best balance of speed and intelligence for day-to-day work.',
      },
    ],
  },
  {
    id: 'hard',
    label: 'Hard problems',
    hint: 'debugging, big codebases, architecture, security',
    options: [
      {
        id: 'difficult-bug',
        label: 'Debugging a difficult bug',
        models: ['sonnet', 'opus'],
        verdict: 'Sonnet — Opus if stuck',
        why: 'More reasoning helps: escalate when Sonnet stops making progress.',
      },
      {
        id: 'large-codebase',
        label: 'Understanding a large codebase',
        models: ['sonnet', 'opus'],
        verdict: 'Sonnet or Opus',
        why: 'Needs more context and analysis than a quick model can hold.',
      },
      {
        id: 'architecture',
        label: 'Designing architecture',
        models: ['opus'],
        verdict: 'Opus',
        why: 'Requires deeper reasoning — decisions here ripple everywhere.',
      },
      {
        id: 'security',
        label: 'Security analysis',
        models: ['opus'],
        verdict: 'Opus',
        why: 'Mistakes can be costly — pay for accuracy.',
      },
    ],
  },
  {
    id: 'products',
    label: 'Building products',
    hint: 'chatbots, agents, things that run at volume',
    options: [
      {
        id: 'chatbot',
        label: 'A simple chatbot',
        models: ['haiku'],
        verdict: 'Haiku',
        why: 'High volume, low cost — latency and price dominate.',
      },
      {
        id: 'agent',
        label: 'An AI agent that uses tools',
        models: ['sonnet', 'opus'],
        verdict: 'Sonnet or Opus',
        why: 'Agents need planning ability — do not skimp on reasoning.',
      },
    ],
  },
]

const stepMotion = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -16 },
  transition: { duration: 0.3, ease: EASE },
}

function GuideChoice({
  onClick,
  title,
  hint,
}: {
  onClick: () => void
  title: string
  hint?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center justify-between gap-4 rounded-xl border border-line bg-tint-1 p-4 text-left transition-colors hover:border-coral/40 hover:bg-coral/[0.05] focus-visible:border-coral/60 focus-visible:outline-none"
    >
      <span>
        <span className="block text-sm font-medium text-ink">{title}</span>
        {hint && <span className="mt-0.5 block text-xs text-faint">{hint}</span>}
      </span>
      <ArrowRight
        size={16}
        aria-hidden
        className="shrink-0 text-faint transition-all group-hover:translate-x-0.5 group-hover:text-coral"
      />
    </button>
  )
}

function DecisionGuide() {
  const reduceMotion = useReducedMotion()
  const [group, setGroup] = useState<GuideGroup | null>(null)
  const [choice, setChoice] = useState<GuideOption | null>(null)

  const step = choice ? 3 : group ? 2 : 1
  const motionProps = reduceMotion ? {} : stepMotion

  const reset = () => {
    setGroup(null)
    setChoice(null)
  }

  return (
    <section className="mt-16">
      <Reveal>
        <Overline>decision guide</Overline>
        <h3 className="mt-3 font-display text-xl font-medium text-ink">
          Which model is right for you?
        </h3>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">
          Answer two quick questions about what you are doing and land on a recommendation.
        </p>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="card mt-6 min-h-[19rem] rounded-2xl p-5 sm:p-7">
          {/* step markers */}
          <div className="mb-5 flex items-center gap-2 font-mono text-[10px] tracking-[0.2em] text-faint uppercase">
            {['what', 'task', 'model'].map((label, i) => (
              <span key={label} className="flex items-center gap-2">
                {i > 0 && <span className="h-px w-5 bg-line" aria-hidden />}
                <span className={step >= i + 1 ? 'text-coral' : ''}>
                  {i + 1} · {label}
                </span>
              </span>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {step === 1 && (
              <motion.div key="step-1" {...motionProps}>
                <p className="text-sm font-medium text-ink">What kind of work is it?</p>
                <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {GUIDE_GROUPS.map((g) => (
                    <GuideChoice
                      key={g.id}
                      title={g.label}
                      hint={g.hint}
                      onClick={() => setGroup(g)}
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {step === 2 && group && (
              <motion.div key="step-2" {...motionProps}>
                <p className="text-sm font-medium text-ink">
                  {group.label} — what exactly are you doing?
                </p>
                <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  {group.options.map((option) => (
                    <GuideChoice
                      key={option.id}
                      title={option.label}
                      onClick={() => setChoice(option)}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setGroup(null)}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-faint transition-colors hover:text-ink focus-visible:text-ink focus-visible:outline-none"
                >
                  <ArrowLeft size={13} aria-hidden /> Back
                </button>
              </motion.div>
            )}

            {step === 3 && choice && (
              <motion.div key="step-3" {...motionProps} aria-live="polite">
                <p className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">
                  {choice.label}
                </p>
                <p className="mt-3 font-display text-2xl font-semibold text-ink">
                  {choice.verdict}
                </p>
                <p className="mt-2 max-w-md border-l-2 border-coral/40 pl-4 text-sm leading-relaxed text-muted">
                  {choice.why}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  {choice.models.map((slug) => {
                    const model = modelBySlug(slug)
                    if (!model) return null
                    return (
                      <Link
                        key={slug}
                        to={`/claude-code/models/${slug}`}
                        className="group inline-flex items-center gap-1.5 rounded-full border border-coral/40 bg-coral/10 px-4 py-1.5 text-sm font-medium text-coral transition-colors hover:bg-coral/20"
                      >
                        <span aria-hidden>{model.icon}</span> Explore {model.name}
                        <ArrowRight
                          size={14}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </Link>
                    )
                  })}
                </div>
                <button
                  type="button"
                  onClick={reset}
                  className="mt-6 inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-xs font-medium text-muted transition-colors hover:border-coral/40 hover:text-ink focus-visible:border-coral/60 focus-visible:outline-none"
                >
                  <RotateCcw size={13} aria-hidden /> Start over
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Reveal>
    </section>
  )
}

/* ── 4 · model effort — what the effort dial is ──────────────────────────── */

const EFFORT_LEVELS = [
  { id: 'low', label: 'Low', level: 1, desc: 'Quick, straightforward tasks.' },
  { id: 'medium', label: 'Medium', level: 2, desc: 'Everyday work — the usual default.' },
  { id: 'high', label: 'High', level: 3, desc: 'Hard problems needing careful reasoning.' },
  { id: 'xhigh', label: 'Xhigh', level: 4, desc: 'The hardest problems — maximum deliberation.' },
] as const

function EffortMeter({ level }: { level: number }) {
  return (
    <span className="flex items-end gap-[3px]" aria-hidden>
      {[1, 2, 3, 4].map((step) => (
        <span
          key={step}
          style={{ height: `${5 + step * 3}px` }}
          className={`w-[4px] rounded-full ${step <= level ? 'bg-coral' : 'bg-tint-2'}`}
        />
      ))}
    </span>
  )
}

function EffortSection() {
  return (
    <section className="mt-16">
      <Reveal>
        <Overline>model effort</Overline>
        <h3 className="mt-3 font-display text-xl font-medium text-ink">
          Effort is a dial, not a different model
        </h3>
        <p className="mt-2 max-w-3xl leading-relaxed text-muted">
          Effort controls how much reasoning the model you're already using spends on each
          response. It doesn't change which model you're on — the same model can run at low,
          medium, high, or xhigh effort. Higher effort means deeper, more careful thinking at the
          price of speed and tokens; lower effort means faster, cheaper, lighter thinking.
        </p>
      </Reveal>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {EFFORT_LEVELS.map((l, i) => (
          <Reveal key={l.id} delay={i * 0.06} className="h-full">
            <div className="card card-hover flex h-full flex-col rounded-2xl p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
                  {l.label}
                </span>
                <EffortMeter level={l.level} />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">{l.desc}</p>
            </div>
          </Reveal>
        ))}
      </div>

      <Reveal delay={0.1}>
        <div className="mt-4 flex items-center gap-3" aria-hidden>
          <span className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">
            faster · cheaper
          </span>
          <span className="h-px flex-1 bg-gradient-to-r from-line to-coral/60" />
          <span className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">
            deeper · slower
          </span>
        </div>
      </Reveal>
    </section>
  )
}

/* ── progress row ────────────────────────────────────────────────────────── */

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

/* ── page ────────────────────────────────────────────────────────────────── */

export default function ModelsPage() {
  return (
    <div className="mx-auto max-w-5xl">
      {/* intro + key principle */}
      <Reveal>
        <Overline>the family</Overline>
        <h2 className="mt-3 font-display text-2xl font-semibold text-ink md:text-3xl">
          Pick the right brain for the job
        </h2>
        <p className="mt-3 max-w-3xl text-lg leading-relaxed text-muted">
          Choosing a Claude model is mainly about how much reasoning, context, and accuracy the task
          requires versus how much speed and cost matter.
        </p>
      </Reveal>
      <Reveal delay={0.05}>
        <div className="mt-6 max-w-3xl rounded-2xl border border-coral/30 bg-coral/[0.07] p-5">
          <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">
            key principle
          </p>
          <p className="mt-2.5 leading-relaxed text-ink">
            Use <strong className="font-semibold">Haiku</strong> for simple tasks,{' '}
            <strong className="font-semibold">Sonnet</strong> for most work, and{' '}
            <strong className="font-semibold">Opus</strong> for problems where mistakes are
            expensive.
          </p>
        </div>
      </Reveal>

      <Lineup />
      <CostCalculator />
      <DecisionGuide />
      <EffortSection />

      {/* switching models + setting the effort — sibling how-to cards */}
      <div className="mt-16 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Reveal delay={0.05} className="h-full">
          <section className="card flex h-full flex-col rounded-2xl p-6 sm:p-8">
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

        <Reveal delay={0.1} className="h-full">
          <section className="card flex h-full flex-col rounded-2xl p-6 sm:p-8">
            <h3 className="font-display text-xl font-medium text-ink">Setting the effort</h3>
            <p className="mt-2 leading-relaxed text-muted">
              Run <code className="rounded bg-tint-2 px-1.5 py-0.5 font-mono text-[0.85em] text-code">/effort</code>{' '}
              to open a picker and choose low, medium, high, or xhigh for the model you're on.
            </p>
            <div className="mt-4">
              <CodeBlock lang="claude" code="/effort" />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-faint">
              Changing the effort doesn't change the model — your conversation continues unchanged.
            </p>
          </section>
        </Reveal>
      </div>

      <ProgressRow />
    </div>
  )
}
