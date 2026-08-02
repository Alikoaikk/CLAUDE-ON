/**
 * One-time import: the Notion snapshot (`src/data/generated.json`) becomes CMS
 * content under `content/`, after which the CMS is the single source of truth
 * and the Notion sync is retired.
 *
 *   node scripts/import-content.mjs [--force]
 *
 * Refuses to overwrite existing content unless `--force` is passed: re-running
 * it after a month of edits would throw those edits away.
 */

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const GENERATED = path.join(ROOT, 'src/data/generated.json')
const PAGES_DIR = path.join(ROOT, 'content/pages')
const SHARED_DIR = path.join(ROOT, 'content/shared')

const force = process.argv.includes('--force')

/** Sections are spaced by 10 so inserts have somewhere to go. */
function sections(list) {
  return list.map((entry, i) => ({
    id: `${entry.type}-${(i + 1) * 10}`,
    type: entry.type,
    sort_order: (i + 1) * 10,
    visible: entry.visible !== false,
    content: entry.content,
  }))
}

const page = (slug, title, description, list) => ({
  slug,
  title,
  description,
  published: true,
  sections: sections(list),
})

async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  if (!force) {
    const exists = await fs.stat(file).then(() => true, () => false)
    if (exists) {
      console.log(`  skip  ${path.relative(ROOT, file)} (already exists — pass --force to replace)`)
      return false
    }
  }
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  console.log(`  write ${path.relative(ROOT, file)}`)
  return true
}

const slugify = (name) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const KNOWN_ROUTES = {
  'claude code': '/claude-code',
  'claude design': '/claude-design',
  'claude.ai': '/claude-ai',
  'claude chrome': '/claude-chrome',
  'claude cowork': '/claude-cowork',
}
const routeFor = (name) => KNOWN_ROUTES[name.trim().toLowerCase()] ?? `/${slugify(name)}`

const asStatus = (s) => (s === 'In progress' || s === 'Done' ? s : 'Not started')

async function main() {
  const gen = JSON.parse(await fs.readFile(GENERATED, 'utf8'))
  console.log(`Importing the Notion snapshot from ${new Date(gen.syncedAt).toDateString()}…\n`)

  /* ------------------------------ the front page ------------------------------ */

  const START_WITH = new Set(['claude code', 'claude.ai'])
  const CURATED = ['claude code', 'claude.ai', 'claude chrome', 'claude cowork']

  const cards = CURATED.flatMap((key) => {
    const c = gen.knowledgeCards.find((k) => k.name.trim().toLowerCase() === key)
    if (!c) return []
    return [
      {
        icon: c.icon,
        name: c.name,
        blurb: `Open the hands-on guide for ${c.name}.`,
        href: routeFor(c.name),
        status: asStatus(c.status),
        startWith: START_WITH.has(key),
      },
    ]
  })

  await writeJson(
    path.join(PAGES_DIR, 'home.json'),
    page('home', 'Claude-ON', 'A guided learning platform for Anthropic’s Claude family.', [
      {
        type: 'hero',
        content: {
          title: 'Claude',
          accent: '-ON',
          heading: 'What is Claude-ON?',
          intro:
            'Claude-ON is a guided learning platform that teaches you Claude step by step, helping you grow from beginner use to an advanced Claude user.',
          showOrb: true,
          scrollCue: 'scroll',
        },
      },
      {
        type: 'section_intro',
        content: {
          chapter: '01',
          kicker: 'the lineup',
          title: 'Claude, everywhere you work',
          lead: 'Claude shows up as many different tools — a chat app, a terminal, a browser helper, and more. Here’s the whole lineup, and a quick “which one do I use for…” guide.',
          anchorId: 'products',
        },
      },
      {
        type: 'products_table',
        content: {
          heading: 'Claude Products Overview',
          columns: { index: '#', title: 'Page Title', where: 'Where' },
          rows: gen.products.map((p) => ({ title: p.title, where: p.where })),
        },
      },
      {
        type: 'use_case_table',
        content: {
          heading: 'What Claude should I use for…',
          columns: { want: 'When I want to…', use: 'Use' },
          rows: gen.useCases.map((u) => ({ want: u.want, use: u.use })),
        },
      },
      {
        type: 'section_intro',
        content: {
          chapter: '02',
          kicker: 'connections',
          title: 'Ecosystem Map',
          lead: 'These tools aren’t separate products — they share one brain (the Claude API) and hand work off to each other. This map shows how they connect.',
          anchorId: 'ecosystem',
        },
      },
      {
        type: 'ecosystem_map',
        content: {
          heading: '',
          quote: 'How Claude products connect and relate to each other.',
          ascii: gen.ascii ?? '',
        },
      },
      {
        type: 'section_intro',
        content: {
          chapter: '03',
          kicker: 'the field notes',
          title: 'What we should know',
          lead: 'Start with Claude Code and Claude.ai — each card opens a deeper, hands-on guide. Then explore Claude Chrome and Claude Cowork when you’re ready.',
          anchorId: 'knowledge',
        },
      },
      {
        type: 'knowledge_gallery',
        content: {
          dbLabel: 'what you need',
          startWithLabel: 'Start with',
          thenExploreLabel: 'Then explore',
          cards,
        },
      },
      {
        type: 'section_intro',
        content: {
          chapter: '04',
          kicker: 'appendix',
          title: 'References & Ideas',
          lead: 'Extra material — source links and a running scratchpad of ideas, skills, and open questions. Tap a heading to expand it.',
          anchorId: 'notes',
        },
      },
      {
        type: 'reference_list',
        content: {
          heading: 'References',
          note: 'open the source',
          references: gen.references.map((r) => ({ label: r.label, href: r.url })),
        },
      },
      {
        type: 'idea_board',
        content: {
          heading: 'Ideas to do',
          tagsLabel: 'Some Tags',
          tags: gen.ideas.tags ?? [],
          skillsLabel: 'Some MCP and github Skills should be added',
          skills: gen.ideas.skills ?? [],
          questionsLabel: 'Questions In mind',
          questions: gen.ideas.questions ?? [],
          images: [
            { src: '/assets/obsidian-with-claude-code.jpg', alt: 'Obsidian with Claude Code' },
            { src: '/assets/screenshot-2026-06-08.png', alt: 'Screenshot from 8 June 2026' },
          ],
        },
      },
      // The agentic-transformation callout, carried over from the idea board.
      {
        type: 'callout',
        content: {
          icon: '❓',
          title: gen.ideas.callout?.title ?? '',
          body: [
            gen.ideas.callout?.vibe,
            gen.ideas.callout?.vibeRed,
            '',
            gen.ideas.callout?.realIntro,
            ...(gen.ideas.callout?.steps ?? []).map((s) => `• ${s.trim()}`),
          ]
            .filter((line) => line !== undefined)
            .join('\n'),
        },
      },
    ]),
  )

  /* ---------------------------- the “what you need” pages ---------------------------- */

  for (const [slug, custom] of Object.entries(gen.customPages ?? {})) {
    const blocks = custom.blocks ?? []
    await writeJson(
      path.join(PAGES_DIR, `${slug}.json`),
      page(slug, custom.name, `${custom.name} — learning notes.`, [
        {
          type: 'hero',
          content: {
            title: custom.name,
            accent: '',
            heading: '',
            intro: '',
            showOrb: false,
            scrollCue: 'scroll',
          },
        },
        ...(blocks.length > 0
          ? [{ type: 'rich_text', content: { heading: '', blocks } }]
          : [
              {
                type: 'callout',
                visible: false,
                content: {
                  icon: custom.icon || '📄',
                  title: 'Nothing here yet',
                  body: 'This page was imported empty. Add sections to fill it in.',
                },
              },
            ]),
      ]),
    )
  }

  /* ------------------------------ Claude Code hub ------------------------------ */

  const codeSections = (gen.codeSections ?? []).filter((s) => !/^test/i.test(s.name))

  await writeJson(
    path.join(PAGES_DIR, 'claude-code.json'),
    page('claude-code', 'Claude Code', 'The Claude Code curriculum.', [
      {
        type: 'hero',
        content: {
          title: 'Claude',
          accent: ' Code',
          heading: '',
          intro: gen.claudeCode?.intro ?? '',
          showOrb: false,
          scrollCue: 'scroll',
        },
      },
      {
        type: 'section_intro',
        content: {
          chapter: '01',
          kicker: 'what it does',
          title: 'Capabilities',
          lead: gen.claudeCode?.capabilitiesOutro ?? '',
          anchorId: 'capabilities',
        },
      },
      {
        type: 'steps',
        content: {
          heading: '',
          lead: '',
          steps: (gen.claudeCode?.capabilities ?? []).map((c) =>
            typeof c === 'string' ? { title: c, body: '' } : { title: c.title ?? '', body: c.body ?? '' },
          ),
        },
      },
      {
        type: 'section_intro',
        content: {
          chapter: '02',
          kicker: 'the curriculum',
          title: 'What you’ll learn',
          lead: 'Each section is a hands-on page. Work through them in order, or jump to what you need.',
          anchorId: 'curriculum',
        },
      },
      {
        type: 'card_grid',
        content: {
          heading: '',
          lead: '',
          columns: 3,
          hover: 'tilt',
          cards: codeSections.map((s) => ({
            icon: s.icon ?? '',
            title: s.name,
            body: s.description ?? '',
            href: `/claude-code/${s.slug ?? slugify(s.name)}`,
          })),
        },
      },
    ]),
  )

  /* -------------------------- per-section curriculum pages -------------------------- */

  for (const section of codeSections) {
    const slug = section.slug ?? slugify(section.name)
    const blocks = section.blocks ?? []
    await writeJson(
      path.join(PAGES_DIR, `claude-code-${slug}.json`),
      page(`claude-code-${slug}`, section.name, section.description ?? '', [
        {
          type: 'hero',
          content: {
            title: section.name,
            accent: '',
            heading: '',
            intro: section.description ?? '',
            showOrb: false,
            scrollCue: 'scroll',
          },
        },
        ...(blocks.length > 0 ? [{ type: 'rich_text', content: { heading: '', blocks } }] : []),
      ]),
    )
  }

  /* -------------------------------- the shared nav -------------------------------- */

  await writeJson(path.join(SHARED_DIR, 'nav.json'), {
    id: 'nav',
    type: 'nav',
    visible: true,
    content: {
      wordmark: 'Claude',
      accent: '-ON',
      links: [
        { label: 'Overview', href: '/#overview' },
        { label: 'Products', href: '/#products' },
        { label: 'Ecosystem', href: '/#ecosystem' },
        { label: 'Knowledge', href: '/#knowledge' },
        { label: 'Notes', href: '/#notes' },
      ],
      showThemeToggle: true,
      showAccount: true,
    },
  })

  console.log('\nDone. The CMS is now the source of truth — edit at /admin.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
