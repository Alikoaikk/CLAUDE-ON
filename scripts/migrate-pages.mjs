/**
 * Move the Claude Code curriculum out of code and into the CMS.
 *
 *   node scripts/migrate-pages.mjs [--force]
 *
 * The hub and its lessons used to be React components reading a Notion
 * snapshot: to change a lesson's words you edited `generated.json` and
 * redeployed. This writes them as ordinary CMS pages — parent/child, the
 * lesson layout, a progress marker on each — after which they are edited at
 * /admin like everything else and this script is never needed again.
 *
 * It refuses to overwrite an existing page unless `--force`, because re-running
 * it after a month of editing would throw that month away.
 *
 * DELIBERATELY NOT HERE: the pages whose copy only ever existed in a component
 * (init, installation-init, models, claude-design). Nothing can derive those
 * from data — they are transcribed by hand into their own content files.
 */

import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const GENERATED = path.join(ROOT, 'src/data/generated.json')
const PAGES_DIR = path.join(ROOT, 'content/pages')

const force = process.argv.includes('--force')

/** Rows are spaced by ten so an insert has somewhere to go. */
const rows = (list) =>
  list.map((entry, i) => ({
    id: `${entry.type}-${(i + 1) * 10}`,
    type: entry.type,
    sort_order: (i + 1) * 10,
    visible: entry.visible !== false,
    content: entry.content,
  }))

/**
 * Absence is the default everywhere in this CMS, so an empty property is left
 * out rather than written as "". A page written with `icon: ''` and one written
 * before icons existed must be byte-identical.
 */
function page({ slug, title, description, sections, ...properties }) {
  const doc = { slug, title, description, published: true }
  for (const [key, value] of Object.entries(properties)) {
    if (value === undefined || value === '' || value === false) continue
    doc[key] = value
  }
  doc.sections = rows(sections)
  return doc
}

async function write(slug, data) {
  const file = path.join(PAGES_DIR, `${slug}.json`)
  if (!force) {
    const exists = await fs.stat(file).then(
      () => true,
      () => false,
    )
    if (exists) {
      console.log(`  skip  ${slug} (already exists — pass --force to replace)`)
      return false
    }
  }
  await fs.mkdir(PAGES_DIR, { recursive: true })
  await fs.writeFile(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  console.log(`  write ${slug}`)
  return true
}

/**
 * The course, as the hub used to group it in code. Grouping is presentation —
 * the order within it is the information, so it is stated here in reading
 * order and an editor can regroup it later without renaming anything.
 */
const PHASES = [
  {
    label: 'Start here',
    hint: 'Get Claude Code running, then teach it about your project.',
    slugs: ['installation-init', 'init'],
  },
  {
    label: 'Core concepts',
    hint: 'The everyday knobs — how Claude thinks, reads your code, and responds.',
    slugs: ['models', 'modes', 'effort-thinking', 'files-context'],
  },
  {
    label: 'Power features',
    hint: 'Scale up with multi-agent workflows, external tools, and team setup.',
    slugs: ['agents-subagents', 'mcp-servers', 'api-auth', 'config-permissions'],
  },
  {
    label: 'Reference',
    hint: 'Hard-won notes worth keeping close.',
    slugs: ['tips-notes'],
  },
]

/** Lessons that live in their own hand-written content file, not in the snapshot. */
const CURATED = {
  init: {
    name: 'Initialize your project',
    icon: '🚀',
    description: 'Run /init so Claude learns how your project works.',
  },
}

/** A page the snapshot has nothing to say about is still a page — it says so. */
const EMPTY_LESSON_BODY =
  'This lesson is being written. The rest of the path is ready — carry on and come back to it.'

async function main() {
  const gen = JSON.parse(await fs.readFile(GENERATED, 'utf8'))

  // the throwaway Notion test page is not a lesson
  const sections = (gen.codeSections ?? []).filter((s) => !/^test/i.test(s.name ?? ''))
  const bySlug = new Map(sections.map((s) => [s.slug, s]))

  const lessonOf = (slug) => {
    const curated = CURATED[slug]
    if (curated) return { slug, ...curated }
    const section = bySlug.get(slug)
    return section
      ? { slug, name: section.name, icon: section.icon ?? '', description: section.description ?? '' }
      : null
  }

  console.log('Moving the Claude Code curriculum into the CMS…\n')

  /* ------------------------------- the hub ------------------------------- */

  const phases = PHASES.map((phase) => ({
    label: phase.label,
    hint: phase.hint,
    lessons: phase.slugs
      .map(lessonOf)
      .filter(Boolean)
      .map((lesson) => ({
        title: lesson.name,
        blurb: lesson.description,
        href: `/claude-code/${lesson.slug}`,
        // deliberately the slug and not the address: these are rows in a
        // reader's progress table, so moving a lesson must not forget who
        // finished it
        progressId: lesson.slug,
      })),
  })).filter((phase) => phase.lessons.length > 0)

  await write(
    'claude-code',
    page({
      slug: 'claude-code',
      title: 'Claude Code',
      description: 'Claude in your terminal — the hands-on guide, lesson by lesson.',
      icon: '💻',
      inNav: true,
      navLabel: 'Claude Code',
      navOrder: 10,
      sections: [
        {
          type: 'hero',
          content: {
            title: 'Claude',
            accent: ' Code',
            heading: 'Claude, in your terminal.',
            intro: gen.claudeCode?.intro ?? '',
            showOrb: false,
            scrollCue: 'scroll',
          },
        },
        {
          type: 'feature_list',
          content: {
            heading: 'What it can do',
            lead: gen.claudeCode?.capabilitiesOutro ?? '',
            columns: 3,
            items: (gen.claudeCode?.capabilities ?? []).map((capability) => ({
              icon: '',
              title: capability,
              body: '',
            })),
          },
        },
        { type: 'lesson_path', content: { eyebrow: 'the path', heading: 'Learn it, step by step', lead: 'Follow the path top to bottom, or jump to any lesson.', phases } },
      ],
    }),
  )

  /* ------------------------------ the lessons ------------------------------ */

  // every lesson the hub points at, in the order the hub lists them
  const ordered = PHASES.flatMap((phase) => phase.slugs)

  for (const [index, slug] of ordered.entries()) {
    if (CURATED[slug]) continue // hand-written, has its own file
    const lesson = lessonOf(slug)
    if (!lesson) continue
    const section = bySlug.get(slug)
    const blocks = section?.blocks ?? []

    await write(
      slug,
      page({
        slug,
        title: lesson.name,
        description: lesson.description,
        parent: 'claude-code',
        layout: 'lesson',
        icon: lesson.icon,
        progressId: slug,
        // a rail of one heading is a rail nobody needs
        showToc: blocks.filter((b) => /^heading_[12]$/.test(b.type ?? '')).length > 1,
        navOrder: (index + 1) * 10,
        sections: [
          blocks.length > 0
            ? { type: 'rich_text', content: { heading: '', blocks } }
            : {
                type: 'text_block',
                content: { heading: lesson.name, body: EMPTY_LESSON_BODY, align: 'left' },
              },
          {
            type: 'progress_marker',
            content: {
              label: 'Mark this lesson once you have finished it.',
              signedOutLabel: 'Sign in to save progress',
              progressId: slug,
            },
          },
        ],
      }),
    )
  }

  console.log('\nDone. These pages are now edited at /admin like any other.')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
