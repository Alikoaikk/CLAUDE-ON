// All content mirrored 1:1 from the "Claude-ON" Notion page.
// Source: https://app.notion.com/p/377b506b03938040b54fe3e903799d0b

export const NOTION_PAGE_URL =
  'https://app.notion.com/p/377b506b03938040b54fe3e903799d0b'

export const hero = {
  title: 'Claude-ON',
  lastUpdated: '🗓️ Last updated: June 2026',
  heading: 'What is Claude ?',
  intro:
    "Claude is Anthropic's family of AI assistants, available across a growing range of interfaces and tools — each designed for a different context and workflow.",
}

export interface Product {
  n: number
  title: string
  where: string
}

export const products: Product[] = [
  { n: 1, title: 'Claude.ai', where: '🖥️ claude.ai - Web, Mobile & Desktop App' },
  { n: 2, title: 'Claude Code', where: '💻 Terminal/CLI' },
  { n: 3, title: 'Claude in Chrome', where: '🌐 Browser (Beta)' },
  { n: 4, title: 'Claude Design', where: '🎨 Inside claude.ai (Web, Desktop, Mobile)' },
  { n: 5, title: 'Claude in Excel', where: '📊 Execel add-In (Beta)' },
  { n: 6, title: 'Claude in PowerPoint', where: '📽️ PowerPoint add-In (Beta)' },
  { n: 7, title: 'Cowork', where: '🗂️ Desktop app (Windows - Mac) *(Beta)' },
  { n: 8, title: 'Claude API', where: '🔌 HTTP API / SDK' },
  { n: 9, title: 'Claude Mythos', where: '👹 - — —-' },
]

export interface UseCase {
  want: string
  use: string
}

export const useCases: UseCase[] = [
  { want: 'Chat, research, write, or get help with anything', use: '🖥️ Claude.ai' },
  { want: 'Write, debug, or refactor code in my terminal', use: '💻 Claude Code' },
  { want: 'Turn a prompt into a prototype, UI mockup, or slide deck', use: '🎨 Claude Design' },
  { want: 'Hand off a design and build it into real code', use: '🎨 Claude Design → 💻 Claude Code' },
  { want: 'Automate and analyze data in my spreadsheet', use: '📊 Claude in Excel' },
  { want: 'Generate or redesign a presentation', use: '📽️ Claude in PowerPoint' },
  { want: 'Browse the web, fill forms, or automate web tasks', use: '🌐 Claude in Chrome' },
  { want: 'Organize files and automate tasks on my desktop', use: '🗂️ Cowork' },
  { want: 'Build my own AI-powered app or product', use: '🔌 Claude API' },
]

export const ecosystem = {
  heading: 'Ecosystem Map',
  quote: 'How Claude products connect and relate to each other.',
  ascii: String.raw`                  ┌─────────────────────┐
                  │     Claude API      │
                  └──────────┬──────────┘
                             │
    ┌────────────────────────┼────────────────────────┐
    │                        │                        │
    ▼                        ▼                        ▼
┌───────────────┐      ┌──────────────────┐     ┌────────────────┐
│   Claude.ai   │      │   Claude Code    │     │ Claude Mythos  │
└───────┬───────┘      └────────┬─────────┘     └────────────────┘
        │                       │
        ▼                       ▼
┌───────────────┐      ┌──────────────────┐
│ Claude Design │ ───► │   Claude Code    │
└───────────────┘      │ (Build the code) │
                       └──────────────────┘

Claude.ai also powers:
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  ┌──────────┐
│ Claude in Chrome │  │ Claude in Excel  │  │Claude in PowerPt │  │  Cowork  │
└──────────────────┘  └──────────────────┘  └──────────────────┘  └──────────┘`,
}

export type Status = 'Not started' | 'In progress' | 'Done'

export interface KnowledgeCard {
  icon: string
  name: string
  status: Status
  url: string
  /** internal route to the page on this site */
  path: string
}

export const knowledgeHeading = 'What we should know'
export const knowledgeDbName = 'what you need'

export const knowledgeCards: KnowledgeCard[] = [
  {
    icon: '💻',
    name: 'Claude code',
    status: 'In progress',
    url: 'https://app.notion.com/p/377b506b0393802aaf3ac4b685117fe4',
    path: '/claude-code',
  },
  {
    icon: '🎨',
    name: 'Claude Design',
    status: 'In progress',
    url: 'https://app.notion.com/p/377b506b0393807e9093e8bd0f3e8ed4',
    path: '/claude-design',
  },
  {
    icon: '🤖',
    name: 'Claude.ai',
    status: 'Not started',
    url: 'https://app.notion.com/p/377b506b039380e5b5a4d9327723721c',
    path: '/claude-ai',
  },
  {
    icon: '🌐',
    name: 'Claude Chrome',
    status: 'Not started',
    url: 'https://app.notion.com/p/377b506b03938040ac00f882b087bcc2',
    path: '/claude-chrome',
  },
  {
    icon: '⚡',
    name: 'Claude Cowork',
    status: 'Not started',
    url: 'https://app.notion.com/p/377b506b03938066887fff7a5ba013ec',
    path: '/claude-cowork',
  },
]

// Bookmark targets aren't exposed by the Notion API; these anchors open the
// exact bookmark blocks on the source page.
export const references = [
  { label: 'Reference 1', url: `${NOTION_PAGE_URL}#377b506b039380148de9e693c3c3edd0` },
  { label: 'Reference 2', url: `${NOTION_PAGE_URL}#377b506b039380fe82eff26a4c422e48` },
  { label: 'Reference 3', url: `${NOTION_PAGE_URL}#37ab506b0393800292bde9612722292c` },
]

export const ideas = {
  tags: ['/godmode', '/devil', '/10x', '/pitch', '/scout', '/compare', '/brief', 'Ultraplan'],
  skills: [
    'Skill : marketing skill by corey haynes - Like cold email',
    'Skill : Stop slop skill',
    'Skill : UI/UX pro max Skill, Design intelligence',
    'Skill to reduce tokens and make claude more usable efficient : context engineering skills',
  ],
  questions: [
    'What is the difference between skill and mcp?',
    'how can we setup ai tools for claude?',
  ],
  callout: {
    icon: '❓',
    title: 'Agentic tranformation :',
    vibe: 'Vibe coders Think agentic coding is :',
    vibeRed: 'Prompt → Pray',
    realIntro: 'What agentic coding really is :',
    steps: [
      'Specification first',
      'Plan and task breakdown',
      'claude.md or Agentic.md',
      'subagents, skills, hooks',
      'context managment',
      'retrieval stack',
      'test driven implementation',
      'verification loops',
      'exit criteria and gates',
      'sanboxing and isolation',
      'trajectory review',
      'agentic Ci/Cd',
      'guardrails',
      'Knowledge hub, Hub and spoke',
      'FeedBack and iteration loop',
    ],
  },
  images: [
    {
      src: '/assets/obsidian-with-claude-code.jpg',
      alt: 'Obsidian with Claude Code',
    },
    {
      src: '/assets/screenshot-2026-06-08.png',
      alt: 'Screenshot 2026-06-08 at 7.48.55 PM',
    },
  ],
}

export const navLinks = [
  { id: 'overview', label: 'Overview' },
  { id: 'products', label: 'Products' },
  { id: 'ecosystem', label: 'Ecosystem' },
  { id: 'knowledge', label: 'Knowledge' },
  { id: 'notes', label: 'Notes' },
]
