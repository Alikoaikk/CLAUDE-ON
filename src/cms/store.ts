/**
 * Where content lives. **This is the only module that knows.**
 *
 * Everything above it goes through the fixed set of functions below, so moving
 * to a real database later means rewriting *this one file* and nothing else —
 * no ORM, no query builder, no migration tool.
 *
 *   content/pages/<slug>.json   One file per page. This is the database.
 *   content/shared/nav.json     Site-wide blocks, rendered on every page.
 *   content/shared/footer.json
 *
 * Content is versioned in git: diffable in a pull request, restorable with
 * `git revert`, needing no server to provision or back up.
 *
 * Runs in Node only (the dev-server middleware and the tests). The browser
 * never imports it — it reads the same JSON as static data.
 *
 * Defaults are stored as ABSENCE (spec §1.6): if "on" is the default, `true`
 * is never written to disk. A row toggled off and back on is byte-identical
 * to one saved before the toggle existed — which is what removes migrations.
 */

import path from 'node:path'
import { listJsonStems, readJson, removeFile, serialise, writeJson } from './files'
import { parsePageProperties, parseSection, parseShared } from './content'
import { starterFor, isSectionType } from './fields'
import { checkSlug } from './slug'
import type { PageSummary } from './types'
import { PAGE_PROPERTY_KEYS } from '@shared/content'
import type {
  Page,
  PageProperties,
  Section,
  SectionType,
  SharedBlock,
  StoredPage,
  StoredSection,
  StoredShared,
} from '@shared/content'

const ROOT = () => process.env.CMS_CONTENT_ROOT ?? path.join(process.cwd(), 'content')
const PAGES_DIR = () => path.join(ROOT(), 'pages')
const SHARED_DIR = () => path.join(ROOT(), 'shared')

/** `basename` so `..` and nested paths can't reach the filesystem — a slug is
 *  always a single path segment. */
const pageFile = (slug: string) => path.join(PAGES_DIR(), `${path.basename(slug)}.json`)
const sharedFile = (name: string) => path.join(SHARED_DIR(), `${path.basename(name)}.json`)

export class StoreError extends Error {}

/* ------------------------- unlocked primitives ------------------------- */

/**
 * For the approval queue ONLY. `serialise` is not reentrant — a job that takes
 * the lock again waits for itself forever — and approving a change must write
 * the content file and the queue file as ONE indivisible step. So the queue
 * takes the lock once and uses these inside it. Nothing else may call them.
 */
export const unlockedReadPage = (slug: string) => readJson<StoredPage>(pageFile(slug))
export const unlockedWritePage = (page: StoredPage) => writeJson(pageFile(page.slug), page)
export const unlockedReadShared = (name: 'nav' | 'footer') =>
  readJson<StoredShared>(sharedFile(name))
export const unlockedWriteShared = (name: 'nav' | 'footer', row: StoredShared) =>
  writeJson(sharedFile(name), row)

/** The single write path for a page: read → apply → write, all inside the
 *  queue, so the document `change` sees is the one written back. */
function mutate<T>(slug: string, change: (page: StoredPage) => T | Promise<T>): Promise<T> {
  return serialise(async () => {
    const page = await unlockedReadPage(slug)
    if (!page) throw new StoreError(`No page “${slug}”.`)
    const result = await change(page)
    await unlockedWritePage(page)
    return result
  })
}

/* ---------------------------------- reads ---------------------------------- */

export async function listPages(): Promise<PageSummary[]> {
  const stems = await listJsonStems(PAGES_DIR())

  const pages: PageSummary[] = []
  for (const stem of stems) {
    const page = await readJson<StoredPage>(path.join(PAGES_DIR(), `${stem}.json`))
    if (!page) continue
    pages.push({
      slug: page.slug,
      title: page.title,
      ...(page.parent ? { parent: page.parent } : {}),
      description: page.description ?? '',
      published: Boolean(page.published),
      sectionCount: page.sections?.length ?? 0,
      hiddenCount: (page.sections ?? []).filter((s) => !s.visible).length,
    })
  }

  // biggest first; ties by title so the order never reshuffles between renders
  return pages.sort((a, b) => b.sectionCount - a.sectionCount || a.title.localeCompare(b.title))
}

/** The page **exactly as stored** — hidden sections included, nothing validated.
 *  This is what the admin UI edits: the raw truth. */
export async function getStoredPage(slug: string): Promise<StoredPage | null> {
  const page = await readJson<StoredPage>(pageFile(slug))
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
    ...(stored.reveal === false ? { reveal: false as const } : {}),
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
    const existing = await unlockedReadPage(slug)
    if (existing) throw new StoreError(`A page already answers to “${slug}”.`)

    const page: StoredPage = {
      slug,
      title: title.trim() || slug,
      description,
      // born unpublished — publishing is always a separate, deliberate click
      published: false,
      sections: [],
    }
    await unlockedWritePage(page)
  })
}

/**
 * Rename a page, reword its title/description, set its page-level properties.
 *
 * The slug is immovable. Properties are stored as ABSENCE: the incoming set is
 * run through the validator, every key it does not return is deleted, and the
 * ones it does are written. That is why a page toggled off and back on is
 * byte-identical to one saved before the toggle existed — and why the delete
 * loop walks the full key list rather than the incoming object, which would
 * leave a cleared property behind forever.
 */
export function updatePageMeta(
  slug: string,
  title: string,
  description: string,
  properties: PageProperties = {},
): Promise<void> {
  return mutate(slug, (page) => {
    page.title = title.trim() || page.slug
    page.description = description
    const next = parsePageProperties(properties, page.slug)
    for (const key of PAGE_PROPERTY_KEYS) delete page[key]
    Object.assign(page, next)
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
    const removed = await removeFile(pageFile(slug))
    if (!removed) throw new StoreError(`No page “${slug}”.`)
  })
}

/* -------------------------------- sections -------------------------------- */

const findSection = (page: StoredPage, id: string): StoredSection => {
  const section = page.sections.find((s) => s.id === id)
  if (!section) throw new StoreError(`No section “${id}” on this page.`)
  return section
}

/** What an editor may set on a row in one save: the whole row bar its position. */
export interface SectionRowPatch {
  content: unknown
  visible: boolean
  background?: string
  reveal?: boolean
}

/** Absence-storage applied in ONE place, so every writer agrees. */
export function applyRowPatch(section: StoredSection, patch: SectionRowPatch): void {
  section.content = patch.content
  section.visible = Boolean(patch.visible)
  if (typeof patch.background === 'string' && patch.background !== '') {
    section.background = patch.background
  } else {
    delete section.background
  }
  if (patch.reveal === false) section.reveal = false
  else delete section.reveal
}

/** Replace one section's content wholesale (words only — row props untouched). */
export function updateSectionContent(slug: string, id: string, content: unknown): Promise<void> {
  return mutate(slug, (page) => {
    findSection(page, id).content = content
  })
}

/** Replace one section's whole editable row: words, visibility, row properties. */
export function updateSectionRow(slug: string, id: string, patch: SectionRowPatch): Promise<void> {
  return mutate(slug, (page) => {
    applyRowPatch(findSection(page, id), patch)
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
 * the gaps of 10 stay available for inserts. If the two rows share a
 * `sort_order` (only a hand-edited file can do that), a swap would be a
 * permanent no-op — the arrow works once and then never again — so ties are
 * broken by renumbering the whole list by tens first. (spec §4.2)
 */
export function moveSection(slug: string, id: string, direction: 'up' | 'down'): Promise<void> {
  return mutate(slug, (page) => {
    let ordered = page.sections.slice().sort((a, b) => a.sort_order - b.sort_order)

    const orders = new Set(ordered.map((s) => s.sort_order))
    if (orders.size !== ordered.length) {
      ordered.forEach((section, i) => {
        section.sort_order = (i + 1) * 10
      })
      ordered = page.sections.slice().sort((a, b) => a.sort_order - b.sort_order)
    }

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

/** Reorder the whole page to the given id order, renumbering by tens.
 *  Refuses when the ids are not exactly the page's rows. */
export function reorderSections(slug: string, order: string[]): Promise<void> {
  return mutate(slug, (page) => {
    const byId = new Map(page.sections.map((s) => [s.id, s]))
    if (order.length !== page.sections.length || order.some((id) => !byId.has(id))) {
      throw new StoreError('That running order no longer matches the page.')
    }
    order.forEach((id, i) => {
      byId.get(id)!.sort_order = (i + 1) * 10
    })
  })
}

/**
 * Add at the bottom, **hidden**, with starter content — so a new section renders
 * immediately (the editor edits words, not a blank form) and placeholder words
 * never reach the public site on their own. Born hidden also means adding
 * never needs approval: it changes nothing the public can see.
 */
export function addSection(slug: string, type: string): Promise<string> {
  if (!isSectionType(type)) {
    return Promise.reject(new StoreError(`Unknown section type “${type}”.`))
  }
  return mutate(slug, (page) => {
    const highest = page.sections.reduce((max, s) => Math.max(max, s.sort_order), 0)
    const sort_order = highest + 10
    // The admin addresses sections by id, so ids must be unique. The number
    // usually matches the sort_order — but reordering swaps sort_orders while
    // ids stay put, so after a move + delete the arithmetic can land on an id
    // that is already taken. Bump until it is free.
    let n = sort_order
    while (page.sections.some((s) => s.id === `${type}-${n}`)) n += 10
    const id = `${type}-${n}`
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
 * A shared block is one row every page renders — the nav and the footer. Each
 * is stored apart from any page so that adding a second page does not mean
 * copying it in and keeping two copies in step, and a wording change (the
 * footer's legal line, say) is made once, not once per page.
 */
async function getStoredShared(name: 'nav' | 'footer'): Promise<StoredShared | null> {
  return unlockedReadShared(name)
}

/** The block ready to render, or `null` when hidden, missing or invalid. */
async function getShared(name: 'nav' | 'footer'): Promise<SharedBlock | null> {
  const stored = await getStoredShared(name)
  if (!stored || !stored.visible) return null
  return parseShared(stored)
}

function updateShared(name: 'nav' | 'footer', content: unknown): Promise<void> {
  return serialise(async () => {
    const current = (await unlockedReadShared(name)) ?? {
      id: name,
      type: name,
      visible: true,
      content: {},
    }
    current.content = content
    await unlockedWriteShared(name, current)
  })
}

function setSharedVisible(name: 'nav' | 'footer', visible: boolean): Promise<void> {
  return serialise(async () => {
    const current = await unlockedReadShared(name)
    if (!current) throw new StoreError(`There is no site ${name === 'nav' ? 'menu' : 'footer'} to hide.`)
    current.visible = visible
    await unlockedWriteShared(name, current)
  })
}

export const getStoredNav = () => getStoredShared('nav')
export const getNav = () => getShared('nav')
export const updateNav = (content: unknown) => updateShared('nav', content)
export const setNavVisible = (visible: boolean) => setSharedVisible('nav', visible)

export const getStoredFooter = () => getStoredShared('footer')
export const getFooter = () => getShared('footer')
export const updateFooter = (content: unknown) => updateShared('footer', content)
export const setFooterVisible = (visible: boolean) => setSharedVisible('footer', visible)

/* --------------------------------- exports --------------------------------- */

export { serialise } from './files'
export { checkSlug, slugify, RESERVED_SLUGS } from './slug'
