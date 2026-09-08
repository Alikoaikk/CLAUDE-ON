/* Code-curated content for the per-model profile pages under
   /claude-code/models/:slug.

   The Models *lesson* itself is CMS content (`content/pages/models.json`);
   this file backs the four profile pages the lesson's matrix links into,
   which are code-owned because no CMS block covers them.

   Keep the two in step: the matrix rows in models.json quote the same
   families, context windows, strengths and best-for lines that appear here.

   Facts (pricing per million tokens, context window, max output, model IDs)
   are the Claude 5 family as of the Claude Code docs — see
   https://code.claude.com/docs/en/model-config. */

/** Spec-sheet fields shared by every model in the line-up. */
export interface ModelSpec {
  slug: string
  name: string
  modelId: string
  icon: string
  /** one-line description, as the model picker phrases it */
  description: string
  /** USD per million tokens */
  pricing: { inputPerMTok: number; outputPerMTok: number }
  /** comparative latency label */
  latency: string
  /** 1 (slower) → 4 (fastest), for the latency meter */
  latencyLevel: 1 | 2 | 3 | 4
  contextWindow: string
  maxOutput: string
}

/** Full profile for a model that has its own detail page. */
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
    slug: 'fable',
    name: 'Fable 5.1',
    modelId: 'claude-fable-5-1',
    icon: '✨',
    tagline: 'The long-horizon specialist',
    description: 'The most capable model, for work larger than a single sitting',
    pricing: { inputPerMTok: 10, outputPerMTok: 50 },
    latency: 'Slower',
    latencyLevel: 1,
    contextWindow: '1M tokens',
    maxOutput: '128K tokens',
    summary:
      'Fable 5.1 is the most capable model available in Claude Code, built for tasks bigger than one sitting. It sustains long autonomous sessions, investigates before it acts, and verifies its own work with far less prompting than anything else in the family. Thinking is always on and cannot be turned off.',
    ratings: { capability: 100, speed: 35, cost: 15 },
    strengths: [
      'Holds a long, multi-hour task without losing the thread',
      'Investigates root causes instead of guessing at symptoms',
      'Verifies its own work with little prompting',
      'Always reasons adaptively — thinking cannot be switched off',
    ],
    bestFor: [
      'Outage and root-cause investigations',
      'Migrations that span many files',
      'Architecture decisions with real ambiguity',
      'Work you would normally break into pieces',
    ],
    chooseWhen:
      'Pick Fable 5.1 for the hardest thing on your list — the ambiguous, long-running problem where you would rather describe the outcome than the steps. It is not the default on any plan, so you have to ask for it.',
    switchCommand: '/model fable',
  },
  {
    slug: 'opus',
    name: 'Opus 5',
    modelId: 'claude-opus-5',
    icon: '🧠',
    tagline: 'The deep thinker',
    description: 'For complex agentic coding and enterprise work',
    pricing: { inputPerMTok: 5, outputPerMTok: 25 },
    latency: 'Moderate',
    latencyLevel: 2,
    contextWindow: '1M tokens',
    maxOutput: '128K tokens',
    summary:
      'Opus 5 is what the `opus` alias resolves to, and what Claude Code runs by default. It is built for hard problems: large refactors, tricky debugging, architecture decisions, and long multi-step tasks where getting it right matters more than getting it fast.',
    ratings: { capability: 92, speed: 55, cost: 35 },
    strengths: [
      'Strong reasoning on complex, multi-step problems',
      'Comfortable holding a large codebase in one window',
      'Reliable on subtle bugs and edge cases',
      'The only family with fast mode (/fast) for lower latency',
    ],
    bestFor: [
      'Large refactors across many files',
      'Debugging problems nobody can figure out',
      'Architecture and design decisions',
      'Long autonomous coding sessions',
    ],
    chooseWhen:
      'Pick Opus 5 for real work by default. It is the model Claude Code starts on, and the one to stay on unless speed, cost or sheer task size argues otherwise.',
    switchCommand: '/model opus',
  },
  {
    slug: 'sonnet',
    name: 'Sonnet 5',
    modelId: 'claude-sonnet-5',
    icon: '⚖️',
    tagline: 'Speed at low cost',
    description: 'The best combination of speed and intelligence',
    pricing: { inputPerMTok: 2, outputPerMTok: 10 },
    latency: 'Fast',
    latencyLevel: 3,
    contextWindow: '1M tokens',
    maxOutput: '128K tokens',
    summary:
      'Sonnet 5 is the balanced middle — smart enough for most real coding work, fast enough to keep a conversation flowing, and less than half the price of Opus. It runs with the full 1 million token context window on the Anthropic API, with no variant to select.',
    ratings: { capability: 80, speed: 80, cost: 70 },
    strengths: [
      'Strong coding ability at conversational speed',
      'A fifth of Fable’s price, with the same context window',
      'Handles most of what Opus can, faster',
      'Always reasons adaptively, so routine turns stay quick',
    ],
    bestFor: [
      'Everyday feature building',
      'Code review and iteration',
      'Writing tests and documentation',
      'Long sessions where cost adds up',
    ],
    chooseWhen:
      'Pick Sonnet 5 when you want to move quickly and the problem is not unusually hard — and when a long session on Opus would cost more than the task is worth.',
    switchCommand: '/model sonnet',
  },
  {
    slug: 'haiku',
    name: 'Haiku 4.5',
    modelId: 'claude-haiku-4-5',
    icon: '⚡',
    tagline: 'The quick one',
    description: 'The fastest model with near-frontier intelligence',
    pricing: { inputPerMTok: 1, outputPerMTok: 5 },
    latency: 'Fastest',
    latencyLevel: 4,
    contextWindow: '200K tokens',
    maxOutput: '64K tokens',
    summary:
      'Haiku 4.5 is the fastest and cheapest of the family. It trades depth for speed — ideal for small, well-defined tasks, high-volume work, and the worker end of a subagent fan-out where latency and cost matter more than reasoning.',
    ratings: { capability: 55, speed: 100, cost: 100 },
    strengths: [
      'Near-instant responses',
      'The lowest cost per task by a wide margin',
      'Good at simple, repetitive edits',
      'A sensible worker model for subagents',
    ],
    bestFor: [
      'Quick one-file edits and renames',
      'Answering simple questions about code',
      'High-volume batch tasks',
      'Fast subagent workers',
    ],
    chooseWhen:
      'Pick Haiku 4.5 when the task is small and clearly defined, or when you are running many of them at once. Note the smaller window: 200K tokens, not the family’s 1M.',
    switchCommand: '/model haiku',
  },
]

export const modelBySlug = (slug: string): ModelProfile | undefined =>
  MODELS.find((m) => m.slug === slug)
