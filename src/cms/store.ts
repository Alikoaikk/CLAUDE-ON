/**
 * Where content lives. **This is the only module that knows.**
 *
 * Everything above it goes through the fixed set of functions below, so moving
 * to a real database later means rewriting *this one file* and nothing else —
 * no ORM, no query builder, no migration tool.
 *
 *   content/pages/<slug>.json   One file per page. This is the database.
 *   content/shared/nav.json     Site-wide blocks, rendered on every page.
 *
 * Content is versioned in git: diffable in a pull request, restorable with
 * `git revert`, needing no server to provision or back up.
 *
 * Runs in Node only (the dev-server middleware and the tests). The browser
 * never imports it — it reads the same JSON as static data.
 */

import { readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseSection, parseShared } from './content'
import { starterFor, isSectionType } from './fields'
import { checkSlug } from './slug'
import type { PageSummary } from './types'
import type {
  Page,
  Section,
  SectionType,
  SharedBlock,
  StoredPage,
  StoredSection,
  StoredShared,
} from '@shared/content'

const ROOT = process.env.CMS_CONTENT_ROOT ?? path.join(process.cwd(), 'content')
const PAGES_DIR = path.join(ROOT, 'pages')
const SHARED_DIR = path.join(ROOT, 'shared')

/** `basename` so `..` and nested paths can't reach the filesystem — a slug is
 *  always a single path segment. */
const pageFile = (slug: string) => path.join(PAGES_DIR, `${path.basename(slug)}.json`)
const sharedFile = (name: string) => path.join(SHARED_DIR, `${path.basename(name)}.json`)

/* ------------------------------ write discipline ------------------------------ */

/**
 * Atomic write: fill a temp file, then `rename` it over the target. `rename`
 * within a directory is atomic on POSIX, so a reader sees either the old file
 * or the complete new one — never a half-written document. A plain `writeFile`
 * truncates first, and a crash mid-write would lose the *whole page*.
 *
 * Pretty-printed and newline-terminated so a git diff shows only the changed line.
 */
async function writeJsonFile(file: string, data: unknown): Promise<void> {
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  const body = `${JSON.stringify(data, null, 2)}\n`
  try {
    await writeFile(tmp, body, 'utf8')
    await rename(tmp, file)
  } catch (err) {
    await unlink(tmp).catch(() => {})
    throw err
  }
}

async function readJsonFile<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw err
  }
}

/**
 * A serialized write queue.
 *
 * Every mutation is a read-modify-write of an **entire** content file. Without
 * serialization two overlapping saves both read the same starting document and
 * the second write wins wholesale — so hiding section A while saving section B
 * would silently revert one of them.
 *
 * It is a promise chain, not a real lock: a single Node process is all the
 * mutual exclusion there is to have. It does **not** protect against a second
 * process editing `content/` at once — the atomic rename is what keeps that
 * from corrupting a file.
 */
let writeQueue: Promise<unknown> = Promise.resolve()

function serialise<T>(job: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(job, job)
  // one failure can't wedge the queue
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

export class StoreError extends Error {}

/** The single write path for a page: read → apply → write, all inside the
 *  queue, so the document `change` sees is the one written back. */
function mutate<T>(slug: string, change: (page: StoredPage) => T | Promise<T>): Promise<T> {
  return serialise(async () => {
    const page = await readJsonFile<StoredPage>(pageFile(slug))
    if (!page) throw new StoreError(`No page “${slug}”.`)
    const result = await change(page)
    await writeJsonFile(pageFile(slug), page)
    return result
  })
}

/* ---------------------------------- reads ---------------------------------- */

export async function listPages(): Promise<PageSummary[]> {
  let files: string[]
  try {
    files = await readdir(PAGES_DIR)
  } catch {
    return []
  }

  const pages: PageSummary[] = []
  for (const file of files) {
    if (!file.endsWith('.json')) continue
    const page = await readJsonFile<StoredPage>(path.join(PAGES_DIR, file))
    if (!page) continue
    pages.push({
      slug: page.slug,
      title: page.title,
      description: page.description ?? '',
      published: Boolean(page.published),
      sectionCount: page.sections?.length ?? 0,
    })
  }

  // biggest first; ties by title so the order never reshuffles between renders
  return pages.sort((a, b) => b.sectionCount - a.sectionCount || a.title.localeCompare(b.title))
}

/** The page **exactly as stored** — hidden sections included, nothing validated.
 *  This is what the admin UI edits: the raw truth. */
export async function getStoredPage(slug: string): Promise<StoredPage | null> {
  const page = await readJsonFile<StoredPage>(pageFile(slug))
  if (!page) return null
  page.sections = (page.sections ?? []).slice().sort((a, b) => a.sort_order - b.sort_order)
  return page
}

/** The page **ready to render** — visible sections only, sorted, each content
 *  blob validated, broken sections dropped individually. */
export async function getPage(slug: string): Promise<Page | null> {
  const stored = await getStoredPage(slug)
  if (!stored) return null
  const sections = stored.sections
    .filter((s) => s.visible)
    .map(parseSection)
    .filter((s): s is Section => s !== null)
  return {
    slug: stored.slug,
    title: stored.title,
    description: stored.description ?? '',
    published: Boolean(stored.published),
    sections,
  }
}

/* ------------------------------ page lifecycle ------------------------------ */

export function createPage(slug: string, title: string, description = ''): Promise<void> {
  const shapeError = checkSlug(slug)
  if (shapeError) return Promise.reject(new StoreError(shapeError))

  return serialise(async () => {
    // Re-checked *inside* the queue: two editors adding the same name would both
    // pass a check made outside it, and the second write would replace the first.
    const existing = await readJsonFile<StoredPage>(pageFile(slug))
    if (existing) throw new StoreError(`A page already answers to “${slug}”.`)

    const page: StoredPage = {
      slug,
      title: title.trim() || slug,
      description,
      // born unpublished — publishing is always a separate, deliberate click
      published: false,
      sections: [],
    }
    await writeJsonFile(pageFile(slug), page)
  })
}

/** Rename a page, reword its title/description. The slug is immovable. */
export function updatePageMeta(slug: string, title: string, description: string): Promise<void> {
  return mutate(slug, (page) => {
    page.title = title.trim() || page.slug
    page.description = description
  })
}

/** The whole page on or off the site. Nothing is deleted. */
export function setPagePublished(slug: string, published: boolean): Promise<void> {
  return mutate(slug, (page) => {
    page.published = published
  })
}

/** Permanent. `home` is refused — the site would have no front page. */
export function deletePage(slug: string): Promise<void> {
  // rejects rather than throwing synchronously, so a caller's `.catch()` sees
  // it like every other refusal
  if (slug === 'home') return Promise.reject(new StoreError('The front page can’t be deleted.'))
  return serialise(async () => {
    try {
      await unlink(pageFile(slug))
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new StoreError(`No page “${slug}”.`)
      }
      throw err
    }
  })
}

/* -------------------------------- sections -------------------------------- */

const findSection = (page: StoredPage, id: string): StoredSection => {
  const section = page.sections.find((s) => s.id === id)
  if (!section) throw new StoreError(`No section “${id}” on this page.`)
  return section
}

/** Replace one section's content wholesale. */
export function updateSectionContent(slug: string, id: string, content: unknown): Promise<void> {
  return mutate(slug, (page) => {
    findSection(page, id).content = content
  })
}

/** Hide or unhide. Content and position are kept. */
export function setSectionVisible(slug: string, id: string, visible: boolean): Promise<void> {
  return mutate(slug, (page) => {
    findSection(page, id).visible = visible
  })
}

/**
 * Move up or down by **swapping neighbours' `sort_order`** — no renumber, so
 * the gaps of 10 stay available for inserts.
 */
export function moveSection(slug: string, id: string, direction: 'up' | 'down'): Promise<void> {
  return mutate(slug, (page) => {
    const ordered = page.sections.slice().sort((a, b) => a.sort_order - b.sort_order)
    const i = ordered.findIndex((s) => s.id === id)
    if (i === -1) throw new StoreError(`No section “${id}” on this page.`)
    const j = direction === 'up' ? i - 1 : i + 1
    if (j < 0 || j >= ordered.length) return // already at the end; nothing to do
    const a = ordered[i]
    const b = ordered[j]
    const tmp = a.sort_order
    a.sort_order = b.sort_order
    b.sort_order = tmp
  })
}

/**
 * Add at the bottom, **hidden**, with starter content — so a new section renders
 * immediately (the editor edits words, not a blank form) and placeholder words
 * never reach the public site on their own.
 */
export function addSection(slug: string, type: string): Promise<string> {
  if (!isSectionType(type)) {
    return Promise.reject(new StoreError(`Unknown section type “${type}”.`))
  }
  return mutate(slug, (page) => {
    const highest = page.sections.reduce((max, s) => Math.max(max, s.sort_order), 0)
    const sort_order = highest + 10
    const id = `${type}-${sort_order}`
    page.sections.push({
      id,
      type,
      sort_order,
      visible: false,
      content: starterFor(type as SectionType),
    })
    return id
  })
}

/** Permanent. The UI steers to hide instead. */
export function deleteSection(slug: string, id: string): Promise<void> {
  return mutate(slug, (page) => {
    const i = page.sections.findIndex((s) => s.id === id)
    if (i === -1) throw new StoreError(`No section “${id}” on this page.`)
    page.sections.splice(i, 1)
  })
}

/* ------------------------------ shared blocks ------------------------------ */

/**
 * A shared block is one row every page renders — the nav today. It is stored
 * apart from any page so that adding a second page does not mean copying it in
 * and keeping two copies in step.
 */
export async function getStoredNav(): Promise<StoredShared | null> {
  return readJsonFile<StoredShared>(sharedFile('nav'))
}

/** The nav ready to render, or `null` when hidden, missing or invalid. */
export async function getNav(): Promise<SharedBlock | null> {
  const stored = await getStoredNav()
  if (!stored || !stored.visible) return null
  return parseShared(stored)
}

export function updateNav(content: unknown): Promise<void> {
  return serialise(async () => {
    const current = (await readJsonFile<StoredShared>(sharedFile('nav'))) ?? {
      id: 'nav',
      type: 'nav',
      visible: true,
      content: {},
    }
    current.content = content
    await writeJsonFile(sharedFile('nav'), current)
  })
}

export function setNavVisible(visible: boolean): Promise<void> {
  return serialise(async () => {
    const current = await readJsonFile<StoredShared>(sharedFile('nav'))
    if (!current) throw new StoreError('There is no site menu to hide.')
    current.visible = visible
    await writeJsonFile(sharedFile('nav'), current)
  })
}

/* --------------------------------- exports --------------------------------- */

export { PAGES_DIR, SHARED_DIR, writeJsonFile }
export { checkSlug, slugify, RESERVED_SLUGS } from './slug'
