/* Code-curated content for the Claude Code → Models lesson and its per-model
   sub-pages, mirroring the Notion "Models" notes (spec table, cost tables,
   decision guide, effort guide).

   Shared here so the overview page (ModelsPage) and the detail sub-pages
   (ModelDetailPage) render from one source of truth.

   `MODELS` holds the three routable profiles (/claude-code/models/:slug).
   `LINEUP` holds the four-model spec comparison (Fable 5 included) — Fable
   has no detail page, so it lives only in the lineup. */

/** Spec-sheet fields shared by every model in the lineup (Notion spec table). */
export interface ModelSpec {
  slug: string
  name: string
  modelId: string
  icon: string
  /** one-line description from the Notion spec table */
  description: string
  /** USD per million tokens */
  pricing: { inputPerMTok: number; outputPerMTok: number }
  /** comparative latency label from the spec table */
  latency: string
  /** 1 (slower) → 4 (fastest), for the latency meter */
  latencyLevel: 1 | 2 | 3 | 4
  contextWindow: string
  maxOutput: string
}

/** Full profile for the three models that have detail pages. */
export interface ModelProfile extends ModelSpec {
  tagline: string
  /** one-paragraph summary for the overview card + detail hero */
  summary: string
  /** 0–100 relative feel, for the comparison bars */
  ratings: { capability: number; speed: number; cost: number }
  strengths: string[]
  bestFor: string[]
  /** when you'd pick this one over the others */
  chooseWhen: string
  /** how to switch to it inside Claude Code */
  switchCommand: string
}

export const MODELS: ModelProfile[] = [
  {
    slug: 'opus',
    name: 'Opus',
    modelId: 'claude-opus-4-8',
    icon: '🧠',
    tagline: 'The deep thinker',
    description: 'For complex agentic coding and enterprise work',
    pricing: { inputPerMTok: 5, outputPerMTok: 25 },
    latency: 'Moderate',
    latencyLevel: 2,
    contextWindow: '1M tokens',
    maxOutput: '128k tokens',
    summary:
      'Opus is the most capable model in the family — built for hard problems: large refactors, tricky debugging, architecture decisions, and long multi-step tasks where getting it right matters more than getting it fast.',
    ratings: { capability: 100, speed: 55, cost: 30 },
    strengths: [
      'Strongest reasoning on complex, multi-step problems',
      'Best at holding large codebases in its head',
      'Most reliable on subtle bugs and edge cases',
      'Supports fast mode (/fast) for quicker output without downgrading',
    ],
    bestFor: [
      'Large refactors across many files',
      'Debugging problems nobody can figure out',
      'Architecture and design decisions',
      'Long autonomous coding sessions',
    ],
    chooseWhen:
      'Pick Opus when the task is genuinely hard — when a wrong answer costs you more time than a slow one.',
    switchCommand: '/model opus',
  },
  {
    slug: 'sonnet',
    name: 'Sonnet',
    modelId: 'claude-sonnet-5',
    icon: '⚖️',
    tagline: 'The everyday default',
    description: 'The best combination of speed and intelligence',
    pricing: { inputPerMTok: 3, outputPerMTok: 15 },
    latency: 'Fast',
    latencyLevel: 3,
    contextWindow: '1M tokens',
    maxOutput: '128k tokens',
    summary:
      'Sonnet is the balanced middle — smart enough for most real coding work, fast enough to keep a conversation flowing. For day-to-day feature work, it is the sensible default.',
    ratings: { capability: 85, speed: 80, cost: 65 },
    strengths: [
      'Strong coding ability at conversational speed',
      'Great cost-to-quality ratio for daily work',
      'Handles most tasks Opus can, faster',
      'Comfortable default for pair-programming flow',
    ],
    bestFor: [
      'Everyday feature building',
      'Code review and iteration',
      'Writing tests and docs',
      'Most tasks, most of the time',
    ],
    chooseWhen:
      'Pick Sonnet as your default. Escalate to Opus only when it gets stuck or the problem is unusually hard.',
    switchCommand: '/model sonnet',
  },
  {
    slug: 'haiku',
    name: 'Haiku',
    modelId: 'claude-haiku-4-5',
    icon: '⚡',
    tagline: 'The quick one',
    description: 'The fastest model with near-frontier intelligence',
    pricing: { inputPerMTok: 1, outputPerMTok: 5 },
    latency: 'Fastest',
    latencyLevel: 4,
    contextWindow: '200k tokens',
    maxOutput: '64k tokens',
    summary:
      'Haiku is the fastest and cheapest of the family. It trades some depth for speed — ideal for small, well-defined tasks and high-volume work where latency and cost matter most.',
    ratings: { capability: 60, speed: 100, cost: 100 },
    strengths: [
      'Near-instant responses',
      'Lowest cost per task by far',
      'Great for simple, repetitive edits',
      'Often used as the worker model for subagents',
    ],
    bestFor: [
      'Quick one-file edits and renames',
      'Answering simple questions about code',
      'High-volume batch tasks',
      'Fast subagent workers',
    ],
    chooseWhen:
      'Pick Haiku when the task is small and clearly defined — speed and cost win, depth is not needed.',
    switchCommand: '/model haiku',
  },
]

/** Fable 5 appears in the spec comparison only — no detail page or route. */
export const FABLE: ModelSpec = {
  slug: 'fable',
  name: 'Fable 5',
  modelId: 'claude-fable-5',
  icon: '✨',
  description: 'Next-generation intelligence for long-running agents',
  pricing: { inputPerMTok: 10, outputPerMTok: 50 },
  latency: 'Slower',
  latencyLevel: 1,
  contextWindow: '1M tokens',
  maxOutput: '128k tokens',
}

/** The four-model spec comparison, in Notion spec-table order. */
export const LINEUP: ModelSpec[] = [FABLE, ...MODELS]

export const modelBySlug = (slug: string): ModelProfile | undefined =>
  MODELS.find((m) => m.slug === slug)
