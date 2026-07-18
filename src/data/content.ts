// Content mirrored from the "Claude-ON" Notion page.
// The editable words live in generated.json, which scripts/sync-notion.mjs
// regenerates from Notion — this file adds types, routes and static structure.
// Source: https://app.notion.com/p/377b506b03938040b54fe3e903799d0b

import gen from './generated.json'

export const NOTION_PAGE_URL =
  'https://app.notion.com/p/377b506b03938040b54fe3e903799d0b'

export const hero = {
  title: 'Claude-ON',
  lastUpdated: gen.hero.lastUpdated,
  heading: 'What is Claude-ON?',
  intro:
    'Claude-ON is a guided learning platform that teaches you Claude step by step, helping you grow from beginner use to an advanced Claude user.',
}

export interface Product {
  n: number
  title: string
  where: string
}

export const products: Product[] = gen.products

export interface UseCase {
  want: string
  use: string
}

export const useCases: UseCase[] = gen.useCases

export const ecosystem = {
  heading: 'Ecosystem Map',
  quote: 'How Claude products connect and relate to each other.',
  ascii: gen.ascii,
}

export type Status = 'Not started' | 'In progress' | 'Done'

export const asStatus = (s: string | null | undefined): Status =>
  s === 'In progress' || s === 'Done' ? s : 'Not started'

export interface KnowledgeCard {
  icon: string
  name: string
  status: Status
  url: string
  /** internal route to the page on this site */
  path: string
  /** part of the highlighted "start with" pair on the home page */
  startWith: boolean
}

const KNOWN_ROUTES: Record<string, string> = {
  'claude code': '/claude-code',
  'claude design': '/claude-design',
  'claude.ai': '/claude-ai',
  'claude chrome': '/claude-chrome',
  'claude cowork': '/claude-cowork',
}

// must match slugify() in scripts/sync-notion.mjs
export const slugify = (name: string) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const routeFor = (name: string) => KNOWN_ROUTES[name.trim().toLowerCase()] ?? `/${slugify(name)}`

export const knowledgeHeading = 'What we should know'
export const knowledgeDbName = 'what you need'

// Curated home listing: only these cards show right now, in this order.
// Keys are the normalized (lowercased) Notion card names; the first two are
// the highlighted "start with" pair. Cards synced from Notion but not listed
// here stay reachable by URL — they just don't appear on the home page.
const CURATED_CARDS = ['claude code', 'claude.ai', 'claude chrome', 'claude cowork']
const START_WITH = new Set(['claude code', 'claude.ai'])

export const knowledgeCards: KnowledgeCard[] = CURATED_CARDS.flatMap((key) => {
  const c = gen.knowledgeCards.find((k) => k.name.trim().toLowerCase() === key)
  if (!c) return []
  return [
    {
      icon: c.icon,
      name: c.name,
      status: asStatus(c.status),
      url: c.url,
      path: routeFor(c.name),
      startWith: START_WITH.has(key),
    },
  ]
})

export const references = gen.references

/* ---- generic synced pages (anything added to the "what you need" db) ---- */

export interface NBlock {
  type: string
  text?: string
  lang?: string
  icon?: string
  url?: string
  cells?: string[][]
  children?: NBlock[]
}

export interface CustomPage {
  icon: string
  name: string
  status: Status
  url: string
  blocks: NBlock[]
}

const rawCustomPages = (gen as { customPages?: Record<string, Omit<CustomPage, 'status'> & { status: string | null }> })
  .customPages ?? {}

export const customPages: Record<string, CustomPage> = Object.fromEntries(
  Object.entries(rawCustomPages).map(([slug, page]) => [
    slug,
    { ...page, status: asStatus(page.status) },
  ]),
)

export const ideas = {
  tags: gen.ideas.tags,
  skills: gen.ideas.skills,
  questions: gen.ideas.questions,
  callout: { icon: '❓', ...gen.ideas.callout },
  // images stay local — Notion file URLs expire hourly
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
