/**
 * The approval queue. A change is a `before`, an `after` and an author, for
 * exactly one addressable thing. `before` is what was live when the editor
 * started, and it is the whole reason this is safe. (spec §9)
 *
 * One record per THING, not per edit: the filename derives from the target,
 * so six saves before submitting leave one change — and `before` is kept from
 * the first save, because re-reading it on every save would quietly launder
 * somebody else's edit into this one. The exception is a REJECTED change:
 * editing it starts again from what is live now, because the reviewer's
 * objection was to the old attempt.
 *
 * The queue guards what the public can see, and nothing else — stated once,
 * in the predicates at the bottom, never inlined into an action.
 *
 * A thing with an unapproved change on it is LOCKED to everyone but that
 * change's author — including a Super User, who unlocks it by approving,
 * sending it back or discarding it in Review. One rule, no theft. A
 * *submitted* change is locked even to its author; they withdraw it first.
 *
 * Approval runs under ONE lock so nothing slips between the check and the
 * write — which is why it uses the store's unlocked primitives inside
 * `serialise` rather than the locked functions, which would deadlock.
 * A stale change is REFUSED, never re-applied: applying anyway would silently
 * destroy whoever moved the live version in the meantime.
 */

import { createHash } from 'node:crypto'
import path from 'node:path'
import { canonicalJson, listJsonStems, readJson, removeFile, sameJson, serialise, writeJson } from './files'
import {
  unlockedReadPage,
  unlockedReadShared,
  unlockedWritePage,
  unlockedWriteShared,
} from './store'
import { parsePageProperties } from './content'
import { canApprove, isSuper, type Actor } from './roles'
import type {
  ChangeTarget,
  ChangeValue,
  PageMetaValue,
  PendingChange,
  QueueCounts,
  SectionRowValue,
  SharedValue,
} from './types'
import type { StoredPage, StoredSection } from '@shared/content'

const DIR = () =>
  path.join(process.env.CMS_CONTENT_ROOT ?? path.join(process.cwd(), 'content'), 'pending')

export class PendingError extends Error {}

/* --------------------------------- identity --------------------------------- */

/** The filename derives from the target: one record per thing. */
export const targetId = (target: ChangeTarget): string =>
  createHash('sha1').update(canonicalJson(target)).digest('hex').slice(0, 16)

const fileFor = (target: ChangeTarget) => path.join(DIR(), `${targetId(target)}.json`)

export function describeTarget(target: ChangeTarget): string {
  switch (target.kind) {
    case 'section':
      return `a block on /${target.slug}`
    case 'order':
      return `the running order of /${target.slug}`
    case 'page':
      return `the page /${target.slug}`
    case 'shared':
      return target.name === 'nav' ? 'the site menu' : 'the site footer'
  }
}

/* ---------------------------------- values ---------------------------------- */

/** A section row as a change carries it: everything but its position. Order is
 *  its own target, so a reorder elsewhere must not stale every section draft. */
export function rowValue(section: StoredSection | null | undefined): SectionRowValue | null {
  if (!section) return null
  const rest: SectionRowValue & { sort_order?: number } = { ...section }
  delete rest.sort_order
  return rest
}

export function pageMetaValue(page: StoredPage): PageMetaValue {
  return {
    title: page.title,
    description: page.description ?? '',
    published: Boolean(page.published),
    // through the validator, so the baseline holds only real, defaulted-away
    // values — otherwise a hand-edited key would read as a change forever
    ...parsePageProperties(page, page.slug),
  }
}

export const orderValue = (page: StoredPage): string[] =>
  page.sections
    .slice()
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s) => s.id)

/* ---------------------------------- reads ---------------------------------- */

export async function getChange(target: ChangeTarget): Promise<PendingChange | null> {
  return readJson<PendingChange>(fileFor(target))
}

export async function listChanges(): Promise<PendingChange[]> {
  const stems = await listJsonStems(DIR())
  const out: PendingChange[] = []
  for (const stem of stems) {
    const change = await readJson<PendingChange>(path.join(DIR(), `${stem}.json`))
    if (change) out.push(change)
  }
  return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export async function changesForPage(slug: string): Promise<PendingChange[]> {
  return (await listChanges()).filter(
    (c) => c.target.kind !== 'shared' && c.target.slug === slug,
  )
}

/**
 * Who may touch the thing this change is about. Locked to everyone but the
 * author; submitted is locked even to the author (withdraw first).
 */
export function lockState(
  change: PendingChange | null,
  actor: Actor,
): { locked: boolean; reason?: string } {
  if (!change) return { locked: false }
  if (change.authorId !== actor.id) {
    return {
      locked: true,
      reason: `${change.authorName} has an unapproved change on this. It unlocks when that change is approved, sent back or discarded.`,
    }
  }
  if (change.status === 'submitted') {
    return {
      locked: true,
      reason: 'You sent this to Review. Withdraw it there to keep editing.',
    }
  }
  return { locked: false }
}

/** §10.1 — three different queue numbers, and the differences matter. */
export async function queueCounts(actor: Actor): Promise<QueueCounts> {
  const changes = await listChanges()
  const submitted = changes.filter((c) => c.status === 'submitted')
  return {
    actionable: submitted.filter((c) => canApprove(actor, c)).length,
    mine: changes.filter((c) => c.authorId === actor.id).length,
    submittedTotal: submitted.length,
  }
}

/* --------------------------------- staging --------------------------------- */

export type StageResult =
  | { ok: true; outcome: 'staged' | 'updated' | 'withdrawn-to-nothing' }
  | { ok: false; error: string }

/**
 * Create or update the one record for this target. `liveValue` is what is
 * live right now: it becomes `before` on first save, and — because the target
 * is locked while a record exists — it still equals the stored `before` on
 * every later save, which is what makes the back-to-live deletion honest.
 */
export function stageChange(input: {
  target: ChangeTarget
  label: string
  actor: Actor
  liveValue: ChangeValue
  after: ChangeValue
}): Promise<StageResult> {
  return serialise(async () => {
    const existing = await readJson<PendingChange>(fileFor(input.target))

    if (existing && existing.authorId !== input.actor.id) {
      return { ok: false as const, error: lockState(existing, input.actor).reason! }
    }
    if (existing && existing.status === 'submitted') {
      return { ok: false as const, error: 'This is in Review. Withdraw it to keep editing.' }
    }

    const now = new Date().toISOString()

    // a rejected change starts again from what is live now — the reviewer's
    // objection was to the old attempt
    const before =
      existing && existing.status !== 'rejected' ? existing.before : input.liveValue

    // an edit that brings the value back to what is already live deletes the
    // record: offering a reviewer a change with an empty diff is not honest
    if (sameJson(input.after, before)) {
      if (existing) await removeFile(fileFor(input.target))
      return { ok: true as const, outcome: 'withdrawn-to-nothing' as const }
    }

    const change: PendingChange = {
      id: targetId(input.target),
      target: input.target,
      label: input.label,
      authorId: input.actor.id,
      authorName: input.actor.name,
      status: 'draft',
      before,
      after: input.after,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await writeJson(fileFor(input.target), change)
    return { ok: true as const, outcome: existing ? ('updated' as const) : ('staged' as const) }
  })
}

/* ------------------------------- transitions ------------------------------- */

type TransitionResult = { ok: true; change: PendingChange } | { ok: false; error: string }

export function submitChange(target: ChangeTarget, actor: Actor): Promise<TransitionResult> {
  return serialise(async () => {
    const change = await readJson<PendingChange>(fileFor(target))
    if (!change) return { ok: false as const, error: 'There is nothing here to submit.' }
    if (change.authorId !== actor.id) {
      return { ok: false as const, error: 'Only its author can submit this change.' }
    }
    if (change.status === 'submitted') {
      return { ok: false as const, error: 'This is already in Review.' }
    }
    const now = new Date().toISOString()
    const next: PendingChange = {
      ...change,
      status: 'submitted',
      submittedAt: now,
      updatedAt: now,
      rejection: undefined,
    }
    await writeJson(fileFor(target), next)
    return { ok: true as const, change: next }
  })
}

export function withdrawChange(target: ChangeTarget, actor: Actor): Promise<TransitionResult> {
  return serialise(async () => {
    const change = await readJson<PendingChange>(fileFor(target))
    if (!change) return { ok: false as const, error: 'That change is gone.' }
    if (change.authorId !== actor.id) {
      return { ok: false as const, error: 'Only its author can withdraw this change.' }
    }
    if (change.status !== 'submitted') {
      return { ok: false as const, error: 'This is not in Review.' }
    }
    const next: PendingChange = {
      ...change,
      status: 'draft',
      submittedAt: undefined,
      updatedAt: new Date().toISOString(),
    }
    await writeJson(fileFor(target), next)
    return { ok: true as const, change: next }
  })
}

export function rejectChange(
  target: ChangeTarget,
  actor: Actor,
  reason: string,
): Promise<TransitionResult> {
  return serialise(async () => {
    const change = await readJson<PendingChange>(fileFor(target))
    if (!change) return { ok: false as const, error: 'That change is gone.' }
    if (change.status !== 'submitted') {
      return { ok: false as const, error: 'Only a submitted change can be sent back.' }
    }
    if (!canApprove(actor, change)) {
      return { ok: false as const, error: 'Your own submission needs another reviewer.' }
    }
    const now = new Date().toISOString()
    const next: PendingChange = {
      ...change,
      status: 'rejected',
      updatedAt: now,
      rejection: { reason: reason.trim() || 'Sent back.', byId: actor.id, byName: actor.name, at: now },
    }
    await writeJson(fileFor(target), next)
    return { ok: true as const, change: next }
  })
}

/** The author abandons a draft, or a Super User clears somebody's lock. */
export function discardChange(target: ChangeTarget, actor: Actor): Promise<TransitionResult> {
  return serialise(async () => {
    const change = await readJson<PendingChange>(fileFor(target))
    if (!change) return { ok: false as const, error: 'That change is already gone.' }
    if (change.authorId !== actor.id && !isSuper(actor)) {
      return { ok: false as const, error: 'Only its author or a Super User can discard this.' }
    }
    await removeFile(fileFor(target))
    return { ok: true as const, change }
  })
}

/* --------------------------------- approval --------------------------------- */

export type ApproveResult =
  | { ok: true; change: PendingChange }
  | {
      ok: false
      code: 'not-found' | 'wrong-status' | 'own-work' | 'gone' | 'stale' | 'refused'
      error: string
    }

/** A page can be deleted while a change waits; `null` is a real value, so the
 *  missing case gets its own sentinel. */
const MISSING = Symbol('missing')

async function liveValueOf(target: ChangeTarget): Promise<ChangeValue | typeof MISSING> {
  switch (target.kind) {
    case 'section': {
      const page = await unlockedReadPage(target.slug)
      if (!page) return MISSING
      return rowValue(page.sections.find((s) => s.id === target.sectionId) ?? null)
    }
    case 'order': {
      const page = await unlockedReadPage(target.slug)
      if (!page) return MISSING
      return orderValue(page)
    }
    case 'page': {
      const page = await unlockedReadPage(target.slug)
      if (!page) return MISSING
      return pageMetaValue(page)
    }
    case 'shared': {
      const row = await unlockedReadShared(target.name)
      if (!row) return MISSING
      return { visible: Boolean(row.visible), content: row.content }
    }
  }
}

async function applyValue(target: ChangeTarget, after: ChangeValue): Promise<void> {
  switch (target.kind) {
    case 'section': {
      const page = await unlockedReadPage(target.slug)
      if (!page) throw new PendingError('That page is gone.')
      const i = page.sections.findIndex((s) => s.id === target.sectionId)
      if (after === null) {
        if (i !== -1) page.sections.splice(i, 1)
      } else {
        const row = after as SectionRowValue
        if (i === -1) {
          const highest = page.sections.reduce((max, s) => Math.max(max, s.sort_order), 0)
          page.sections.push({ ...row, sort_order: highest + 10 } as StoredSection)
        } else {
          // the row's position belongs to the order target: preserve it
          page.sections[i] = { ...row, sort_order: page.sections[i].sort_order } as StoredSection
        }
      }
      await unlockedWritePage(page)
      return
    }
    case 'order': {
      const page = await unlockedReadPage(target.slug)
      if (!page) throw new PendingError('That page is gone.')
      const order = after as string[]
      const byId = new Map(page.sections.map((s) => [s.id, s]))
      order.forEach((id, i) => {
        const section = byId.get(id)
        if (section) section.sort_order = (i + 1) * 10
      })
      await unlockedWritePage(page)
      return
    }
    case 'page': {
      const page = await unlockedReadPage(target.slug)
      if (!page) throw new PendingError('That page is gone.')
      const meta = after as PageMetaValue
      page.title = meta.title
      page.description = meta.description
      page.published = Boolean(meta.published)
      if (meta.reveal === false) page.reveal = false
      else delete page.reveal
      await unlockedWritePage(page)
      return
    }
    case 'shared': {
      const row = await unlockedReadShared(target.name)
      const value = after as SharedValue
      await unlockedWriteShared(target.name, {
        id: row?.id ?? target.name,
        type: row?.type ?? target.name,
        visible: Boolean(value.visible),
        content: value.content,
      })
      return
    }
  }
}

/**
 * Under ONE lock, so nothing slips between the check and the write:
 * not-found → wrong-status → own-work → gone → STALE → apply → delete.
 */
export function approveChange(target: ChangeTarget, actor: Actor): Promise<ApproveResult> {
  return serialise(async () => {
    const change = await readJson<PendingChange>(fileFor(target))
    if (!change) {
      return { ok: false as const, code: 'not-found' as const, error: 'That change is gone.' }
    }
    if (change.status !== 'submitted') {
      return {
        ok: false as const,
        code: 'wrong-status' as const,
        error: 'Only a submitted change can be approved.',
      }
    }
    if (!canApprove(actor, change)) {
      return {
        ok: false as const,
        code: 'own-work' as const,
        error: 'Your own submission needs another reviewer.',
      }
    }

    const live = await liveValueOf(target)
    if (live === MISSING) {
      return {
        ok: false as const,
        code: 'gone' as const,
        error: 'What this change edits no longer exists. Discard it.',
      }
    }
    if (!sameJson(live, change.before)) {
      // REFUSED, never re-applied: applying anyway would silently destroy
      // whoever moved the live version in the meantime
      return {
        ok: false as const,
        code: 'stale' as const,
        error:
          'The live version changed since this was written. Send it back and ask for it to be made again against the current version.',
      }
    }

    await applyValue(target, change.after)
    await removeFile(fileFor(target))
    return { ok: true as const, change }
  })
}

/* ----------------------- what needs review — §9.4 ----------------------- */

/** The queue guards what the public can see. Nothing else. */

export const sectionChangeIsPublic = (
  pagePublished: boolean,
  before: SectionRowValue | null,
  after: SectionRowValue | null,
): boolean => pagePublished && (Boolean(before?.visible) || Boolean(after?.visible))

/** …when the rows that actually moved include a visible one. */
export function orderChangeIsPublic(page: StoredPage, after: string[]): boolean {
  if (!page.published) return false
  const live = orderValue(page)
  const visible = new Map(page.sections.map((s) => [s.id, Boolean(s.visible)]))
  return live.some((id, i) => after[i] !== id && (visible.get(id) || visible.get(after[i] ?? '')))
}

export const pageChangeIsPublic = (pagePublished: boolean, afterPublished: boolean): boolean =>
  pagePublished || afterPublished

export const sharedChangeIsPublic = (blockVisible: boolean, afterVisible: boolean): boolean =>
  blockVisible || afterVisible
