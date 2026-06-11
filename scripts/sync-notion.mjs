// Syncs editable content from the Claude-ON Notion page into src/data/generated.json.
//
// Usage:  NOTION_TOKEN=secret_xxx node scripts/sync-notion.mjs
//
// Requires a Notion internal integration (notion.so/my-integrations) that has
// been given access to the Claude-ON page (Share → connections → your integration).
// Each top-level section is parsed independently and falls back to the previous
// value on failure, so a partial Notion change can never break the site build.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const MAIN_PAGE_ID = '377b506b03938040b54fe3e903799d0b'
const OUT = path.join(ROOT, 'src/data/generated.json')

// token from the environment, or from a git-ignored .env.local in the project root
function readToken() {
  if (process.env.NOTION_TOKEN) return process.env.NOTION_TOKEN
  try {
    const env = fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8')
    return env.match(/^NOTION_TOKEN\s*=\s*["']?([^"'\n]+)/m)?.[1]?.trim()
  } catch {
    return undefined
  }
}

const TOKEN = readToken()

if (!TOKEN) {
  console.error(
    'NOTION_TOKEN is not set — skipping sync, keeping the committed snapshot.\n' +
      'Create an integration at https://www.notion.so/my-integrations, connect it\n' +
      'to the Claude-ON page (••• → Connections), then put the secret in .env.local:\n' +
      '  NOTION_TOKEN=ntn_xxx',
  )
  process.exit(0)
}

/* ---------------- Notion API helpers ---------------- */

async function api(pathname, init = {}) {
  const res = await fetch(`https://api.notion.com/v1${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Notion-Version': '2022-06-28',
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
  if (!res.ok) throw new Error(`${pathname} → ${res.status}: ${(await res.text()).slice(0, 200)}`)
  return res.json()
}

async function children(blockId) {
  const out = []
  let cursor
  do {
    const page = await api(
      `/blocks/${blockId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`,
    )
    out.push(...page.results)
    cursor = page.has_more ? page.next_cursor : undefined
  } while (cursor)
  return out
}

async function queryDb(dbId) {
  const out = []
  let cursor
  do {
    const page = await api(`/databases/${dbId}/query`, {
      method: 'POST',
      body: JSON.stringify(cursor ? { start_cursor: cursor } : {}),
    })
    out.push(...page.results)
    cursor = page.has_more ? page.next_cursor : undefined
  } while (cursor)
  return out
}

const text = (rich = []) => rich.map((t) => t.plain_text).join('')
const blockText = (b) => text(b[b.type]?.rich_text)

/** rich text → light markdown (preserves bold and inline code) */
const md = (rich = []) =>
  rich
    .map((t) => {
      let s = t.plain_text
      if (t.annotations?.code) s = `\`${s}\``
      else if (t.annotations?.bold) s = `**${s}**`
      return s
    })
    .join('')
    .replace(/\*\*\*\*/g, '') // merge adjacent bold runs

/** Depth-first collect of blocks of a given type, descending into layout blocks. */
async function collect(blocks, type, depth = 3) {
  const found = []
  for (const b of blocks) {
    if (b.type === type) found.push(b)
    const isLayout = ['column_list', 'column', 'synced_block'].includes(b.type)
    if (depth > 0 && b.has_children && (isLayout || b.type === type)) {
      found.push(...(await collect(await children(b.id), type, depth - 1)).filter((x) => x !== b))
    }
  }
  return found
}

const pageUrl = (id) => `https://app.notion.com/p/${id.replaceAll('-', '')}`

const pageTitle = (page) => {
  const prop = Object.values(page.properties).find((p) => p.type === 'title')
  return text(prop?.title)
}

const pageStatus = (page) => {
  const prop = Object.values(page.properties).find((p) => p.type === 'status')
  return prop?.status?.name ?? null
}

/* ---------------- section extractors ---------------- */

async function tableRows(tableBlock) {
  const rows = await children(tableBlock.id)
  return rows.filter((r) => r.type === 'table_row').map((r) => r.table_row.cells.map(text))
}

async function extract() {
  const prev = JSON.parse(fs.readFileSync(OUT, 'utf8'))
  const next = { ...prev, syncedAt: new Date().toISOString() }
  const blocks = await children(MAIN_PAGE_ID)
  const failures = []

  const attempt = async (key, fn) => {
    try {
      const value = await fn()
      if (value !== undefined) next[key] = value
    } catch (err) {
      failures.push(`${key}: ${err.message}`)
    }
  }

  await attempt('hero', async () => {
    const paragraphs = await collect(blocks, 'paragraph', 1)
    const lastUpdated = paragraphs.map(blockText).find((t) => t.includes('🗓'))
    const headingIdx = blocks.findIndex((b) => b.type?.startsWith('heading') && blockText(b).startsWith('What is Claude'))
    const intro = blocks.slice(headingIdx + 1).find((b) => b.type === 'paragraph' && blockText(b).trim())
    return {
      lastUpdated: lastUpdated ?? prev.hero.lastUpdated,
      intro: intro ? blockText(intro) : prev.hero.intro,
    }
  })

  const tables = await collect(blocks, 'table')
  await attempt('products', async () => {
    for (const t of tables) {
      const rows = await tableRows(t)
      if (rows[0]?.[0]?.trim() === '#') {
        return rows.slice(1).map((cells, i) => ({
          n: Number(cells[0]) || i + 1,
          title: cells[1] ?? '',
          where: cells[2] ?? '',
        }))
      }
    }
  })

  await attempt('useCases', async () => {
    for (const t of tables) {
      const rows = await tableRows(t)
      if (rows[0]?.[0]?.startsWith('When I want')) {
        return rows.slice(1).map((cells) => ({ want: cells[0] ?? '', use: cells[1] ?? '' }))
      }
    }
  })

  await attempt('ascii', async () => {
    const code = blocks.find((b) => b.type === 'code')
    if (!code) return undefined
    // strip the common left margin so the diagram doesn't scroll sideways
    const lines = text(code.code.rich_text).replace(/\s+$/, '').split('\n')
    const margin = Math.min(
      ...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length),
    )
    return lines.map((l) => l.slice(margin).replace(/\s+$/, '')).join('\n')
  })

  await attempt('knowledgeCards', async () => {
    const db = blocks.find((b) => b.type === 'child_database' && /what you need/i.test(b.child_database.title))
    if (!db) return undefined
    const pages = await queryDb(db.id)
    pages.sort((a, b) => a.created_time.localeCompare(b.created_time))
    // keep the snapshot's familiar ordering for cards that already exist
    const order = (name) => {
      const i = prev.knowledgeCards.findIndex((c) => c.name === name)
      return i === -1 ? 99 : i
    }
    return pages
      .map((p) => ({
        icon: p.icon?.emoji ?? '📄',
        name: pageTitle(p).trim(),
        status: pageStatus(p),
        url: pageUrl(p.id),
      }))
      .sort((a, b) => order(a.name) - order(b.name))
  })

  // generic block serialization for pages rendered by the NotionBlocks component
  async function serializeBlocks(id, depth = 0) {
    if (depth > 3) return []
    const out = []
    for (const b of await children(id)) {
      const rich = b[b.type]?.rich_text
      const kids = async () => (b.has_children ? serializeBlocks(b.id, depth + 1) : [])
      switch (b.type) {
        case 'column_list': {
          for (const col of await children(b.id)) {
            if (col.type === 'column') out.push(...(await serializeBlocks(col.id, depth + 1)))
          }
          break
        }
        case 'table':
          out.push({ type: 'table', cells: await tableRows(b) })
          break
        case 'code':
          out.push({ type: 'code', text: text(b.code.rich_text), lang: b.code.language })
          break
        case 'callout':
          out.push({ type: 'callout', icon: b.callout.icon?.emoji, text: md(rich), children: await kids() })
          break
        case 'toggle':
          out.push({ type: 'toggle', text: md(rich), children: await kids() })
          break
        case 'bookmark':
          out.push({ type: 'bookmark', url: b.bookmark.url, text: text(b.bookmark.caption) })
          break
        case 'image': {
          const url = b.image?.external?.url
          if (url) out.push({ type: 'image', url, text: text(b.image.caption) })
          break // Notion-hosted file URLs expire hourly — skipped
        }
        case 'child_page':
          out.push({ type: 'child_page', text: b.child_page.title, url: pageUrl(b.id) })
          break
        case 'heading_1':
        case 'heading_2':
        case 'heading_3':
        case 'paragraph':
        case 'quote':
        case 'bulleted_list_item':
        case 'numbered_list_item':
        case 'to_do':
          if (md(rich).trim() || b.type.startsWith('heading')) {
            out.push({ type: b.type, text: md(rich), children: await kids() })
          }
          break
        case 'divider':
          out.push({ type: 'divider' })
          break
        default:
          break
      }
    }
    return out
  }

  await attempt('customPages', async () => {
    const cards = next.knowledgeCards ?? prev.knowledgeCards
    const pages = {}
    for (const card of cards) {
      // pages with bespoke designs are synced by their own extractors
      if (/^claude code$/i.test(card.name.trim()) || /^claude design$/i.test(card.name.trim())) continue
      const slug = slugify(card.name)
      const id = card.url.split('/p/')[1]
      pages[slug] = {
        icon: card.icon,
        name: card.name.trim(),
        status: card.status,
        url: card.url,
        blocks: await serializeBlocks(id),
      }
    }
    return pages
  })

  const toggles = await collect(blocks, 'toggle')

  await attempt('references', async () => {
    const refToggle = toggles.find((t) => /references/i.test(blockText(t)))
    if (!refToggle) return undefined
    const kids = await children(refToggle.id)
    const bookmarks = kids.filter((b) => b.type === 'bookmark')
    if (!bookmarks.length) return undefined
    return bookmarks.map((b, i) => {
      const caption = text(b.bookmark.caption)
      let label = caption
      if (!label) {
        try {
          label = new URL(b.bookmark.url).hostname.replace(/^www\./, '')
        } catch {
          label = `Reference ${i + 1}`
        }
      }
      return { label, url: b.bookmark.url }
    })
  })

  await attempt('ideas', async () => {
    const ideasToggle = toggles.find((t) => /ideas to do/i.test(blockText(t)))
    if (!ideasToggle) return undefined
    const kids = await children(ideasToggle.id)
    const result = { ...prev.ideas }

    // lists under each heading, in document order
    let bucket = null
    const buckets = { tags: [], skills: [], questions: [] }
    for (const b of kids) {
      if (b.type?.startsWith('heading')) {
        const h = blockText(b).toLowerCase()
        bucket = h.includes('tag') ? 'tags' : h.includes('skill') ? 'skills' : h.includes('question') ? 'questions' : null
      } else if ((b.type === 'bulleted_list_item' || b.type === 'numbered_list_item') && bucket) {
        buckets[bucket].push(blockText(b))
      }
    }
    for (const key of Object.keys(buckets)) if (buckets[key].length) result[key] = buckets[key]

    const callout = kids.find((b) => b.type === 'callout')
    if (callout) {
      const rich = callout.callout.rich_text
      const lines = text(rich).split('\n').map((l) => l.replace(/^[-\s]+/, '').trim()).filter(Boolean)
      const red = rich.find((t) => t.annotations?.color?.includes('red'))
      const calloutKids = callout.has_children ? await children(callout.id) : []
      const steps = calloutKids.filter((b) => b.type === 'numbered_list_item').map(blockText)
      const realIntro = calloutKids
        .filter((b) => b.type === 'paragraph')
        .map(blockText)
        .find((t) => t.includes('really'))
      result.callout = {
        title: lines[0] ?? prev.ideas.callout.title,
        vibe: (red ? text(rich).split(red.plain_text)[0] : lines[1] ?? '')
          .split('\n').pop().replace(/^[-\s]+/, '').trim() || prev.ideas.callout.vibe,
        vibeRed: red?.plain_text ?? prev.ideas.callout.vibeRed,
        realIntro: realIntro?.replace(/^[-\s]+/, '').trim() ?? prev.ideas.callout.realIntro,
        steps: steps.length ? steps : prev.ideas.callout.steps,
      }
    }
    return result
  })

  // ---- Claude Code hub page ----
  const codeCard = next.knowledgeCards?.find?.((c) => /claude code/i.test(c.name)) ??
    prev.knowledgeCards.find((c) => /claude code/i.test(c.name))
  const codePageId = codeCard?.url?.split('/p/')[1]

  if (codePageId) {
    const codeBlocks = await children(codePageId)

    await attempt('claudeCode', async () => {
      const paragraphs = await collect(codeBlocks, 'paragraph')
      const bullets = await collect(codeBlocks, 'bulleted_list_item')
      const intro = paragraphs.map(blockText).find((t) => /command-line tool/i.test(t))
      const outro = paragraphs.map(blockText).find((t) => /command line/i.test(t) && !/command-line tool/i.test(t))
      return {
        intro: intro ?? prev.claudeCode.intro,
        capabilities: bullets.length ? bullets.map(blockText) : prev.claudeCode.capabilities,
        capabilitiesOutro: outro ?? prev.claudeCode.capabilitiesOutro,
      }
    })

    await attempt('codeSections', async () => {
      // 1. the "What You'll Learn" reference table (curated names + descriptions)
      let rows = []
      for (const t of await collect(codeBlocks, 'table')) {
        const r = await tableRows(t)
        if (r[0]?.[1]?.trim() === 'Section') {
          rows = r.slice(1)
          break
        }
      }

      const tableSections = rows.map(([, nameCell, description]) => {
        const m = nameCell.trim().match(/^(\p{Extended_Pictographic}️?\s*)?(.*)$/u)
        return {
          name: (m?.[2] ?? nameCell).trim(),
          icon: m?.[1]?.trim() || '📄',
          description: description?.trim() ?? '',
        }
      })

      // 2. the Sections database (status + clickable page + content per section)
      const dbPages = []
      const db = codeBlocks.find(
        (b) => b.type === 'child_database' && /sections/i.test(b.child_database.title),
      )
      if (db) {
        for (const p of await queryDb(db.id)) {
          dbPages.push({
            id: p.id,
            name: pageTitle(p).trim(),
            icon: p.icon?.emoji ?? null,
            status: pageStatus(p),
          })
        }
      }

      // 3. merge: one card per section, keyed loosely so & / and / plural align.
      //    Table row provides curated name + description; the DB page provides
      //    status, the clickable URL, and the serialized page content.
      const order = []
      const byKey = new Map()
      const upsert = (key) => {
        if (!byKey.has(key)) {
          byKey.set(key, { name: '', icon: '📄', description: '', status: null, notionUrl: null, blocks: [] })
          order.push(key)
        }
        return byKey.get(key)
      }

      for (const s of tableSections) {
        const e = upsert(fuzzyKey(s.name))
        e.name = s.name
        e.icon = s.icon
        e.description = s.description
      }

      for (const p of dbPages) {
        const e = upsert(fuzzyKey(p.name))
        if (!e.name) e.name = p.name // DB-only page (e.g. "Test page")
        if (p.icon) e.icon = p.icon
        e.status = p.status
        e.notionUrl = pageUrl(p.id)
        e.blocks = await serializeBlocks(p.id)
      }

      const result = order.map((k) => {
        const e = byKey.get(k)
        return { ...e, slug: slugify(e.name) }
      })
      return result.length ? result : undefined
    })
  }

  // ---- Installation & init page ----
  await attempt('installation', async () => {
    const PAGE_ID = '377b506b039380ab8bc7f101f2b91988'
    const top = await children(PAGE_ID)
    const prevInst = prev.installation ?? {}
    const result = { ...prevInst }

    // "Before you Begin": lead paragraph + checklist, before the Setup Steps heading
    const lead = top.find((b) => b.type === 'paragraph' && blockText(b).trim())
    const items = top.filter((b) => b.type === 'bulleted_list_item').map(blockText)
    result.before = {
      heading:
        top.filter((b) => b.type?.startsWith('heading')).map(blockText)
          .find((t) => /before/i.test(t))?.replace(/^[-\s]+/, '') ?? prevInst.before?.heading,
      lead: lead ? blockText(lead) : prevInst.before?.lead,
      items: items.length ? items : prevInst.before?.items,
    }

    // the three numbered callouts (1️⃣ install, 2️⃣ login, 3️⃣ first session)
    const callouts = await collect(top, 'callout')
    const byBadge = (emoji) => callouts.find((c) => c.callout.icon?.emoji === emoji)

    const install = byBadge('1️⃣')
    if (install) {
      const kids = await children(install.id)
      const methods = []
      let homebrew = null
      const notes = []
      let pastDivider = false
      for (let i = 0; i < kids.length; i++) {
        const b = kids[i]
        if (b.type === 'divider') pastDivider = true
        if (b.type?.startsWith('heading')) {
          const code = kids.slice(i + 1).find((k) => k.type === 'code')
          if (!code) continue
          const entry = { label: blockText(b), lang: code.code.language, code: text(code.code.rich_text) }
          if (pastDivider) homebrew = entry
          else methods.push(entry)
        }
        if (b.type === 'callout') notes.push({ pastDivider, text: md(b.callout.rich_text) })
      }
      result.install = {
        ...prevInst.install,
        title: text(install.callout.rich_text).split('\n')[0] || prevInst.install?.title,
        methods: methods.length ? methods : prevInst.install?.methods,
        nativeNote: notes.find((n) => !n.pastDivider)?.text ?? prevInst.install?.nativeNote,
        homebrew: homebrew ?? prevInst.install?.homebrew,
        homebrewNote: notes.find((n) => n.pastDivider)?.text ?? prevInst.install?.homebrewNote,
      }
    }

    const login = byBadge('2️⃣')
    if (login) {
      const kids = await children(login.id)
      const codes = kids.filter((b) => b.type === 'code')
      const note = kids.find((b) => b.type === 'callout')
      result.login = {
        ...prevInst.login,
        title: text(login.callout.rich_text).split('\n')[0] || prevInst.login?.title,
        runLabel: kids.filter((b) => b.type?.startsWith('heading')).map(blockText)[0] ?? prevInst.login?.runLabel,
        runCode: codes[0] ? text(codes[0].code.rich_text) : prevInst.login?.runCode,
        note: note ? md(note.callout.rich_text) : prevInst.login?.note,
        loginCode: codes[1] ? text(codes[1].code.rich_text) : prevInst.login?.loginCode,
      }
    }

    const first = byBadge('3️⃣')
    if (first) {
      const lines = text(first.callout.rich_text).split('\n').map((l) => l.trim())
      result.firstSession = {
        ...prevInst.firstSession,
        title: lines[0] || prevInst.firstSession?.title,
        note: lines.slice(1).filter(Boolean).join('\n') || prevInst.firstSession?.note,
      }
    }

    return result
  })

  return { next, failures }
}

const normalize = (name) =>
  name.toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

// Loose key for matching a "What You'll Learn" table row to its Sections
// database page: treats & / and / punctuation as the same and ignores
// singular-vs-plural, so "Effort & Thinking" === "Effort and thinking" and
// "Config & Permissions" === "Config - Permission".
const STOPWORDS = new Set(['and', 'the', 'of', 'a', 'to', 'in', 'with'])
const fuzzyKey = (name) =>
  name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w && !STOPWORDS.has(w))
    .map((w) => w.replace(/s$/, '')) // crude singularize
    .sort()
    .join(' ')

// must match routeFor() in src/data/content.ts
const slugify = (name) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

/* ---------------- run ---------------- */

const { next, failures } = await extract()
fs.writeFileSync(OUT, JSON.stringify(next, null, 2) + '\n')
console.log(`Synced Notion → ${path.relative(process.cwd(), OUT)}`)
if (failures.length) {
  console.warn('Some sections kept their previous values:')
  for (const f of failures) console.warn('  -', f)
}
