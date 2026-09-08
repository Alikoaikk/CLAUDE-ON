/**
 * Shapes that cross the wire between the editor and the store.
 *
 * They live apart from `store.ts` / `pending.ts` / `media.ts` because those
 * modules import `node:fs` — the browser must be able to name these types
 * without pulling the filesystem in behind them.
 */

import type { PageProperties } from '@shared/content'
import type { StoredSection, StoredShared } from '@shared/content'
import type { Capability, Role } from './roles'

export interface PageSummary {
  slug: string
  title: string
  /** the page it sits under, which is half of its address — a summary without
   *  it can only guess, and guessed `/models` for a page living at
   *  `/claude-code/models` */
  parent?: string
  description: string
  published: boolean
  sectionCount: number
  /** the dashboard's health check: blocks kept but switched off */
  hiddenCount: number
}

export interface LibraryImage {
  /** the path the browser asks for, e.g. `/uploads/hero.png` */
  src: string
  name: string
  bytes: number
}

export interface Destination {
  href: string
  label: string
  group: string
  /** unpublished pages and hidden sections are offered, but flagged */
  offline: boolean
}

/* --------------------------------- people --------------------------------- */

/** The signed-in person as the browser sees them. */
export interface SessionUser {
  id: string
  username: string
  name: string
  roles: Role[]
  capabilities: Capability[]
}

export interface PersonSummary {
  id: string
  username: string
  name: string
  roles: Role[]
  active: boolean
  capabilities: Capability[]
  createdAt: string
}

/* ------------------------------ the queue ------------------------------ */

/** Exactly one addressable thing a change can be about. (spec §9.1) */
export type ChangeTarget =
  | { kind: 'section'; slug: string; sectionId: string }
  | { kind: 'order'; slug: string }
  | { kind: 'page'; slug: string }
  | { kind: 'shared'; name: 'nav' | 'footer' }

export type ChangeStatus = 'draft' | 'submitted' | 'rejected'

/** A section row as a change carries it: the WHOLE row, minus its position —
 *  order is its own target, so a reorder must not stale every section draft. */
export type SectionRowValue = Omit<StoredSection, 'sort_order'>

/** Page meta + page-level settings ride the page target together, so one page
 *  never has two things waiting in Review.
 *
 *  It extends PageProperties rather than restating them: a property added to
 *  the contract and forgotten here would edit fine and never reach Review. */
export interface PageMetaValue extends PageProperties {
  title: string
  description: string
  published: boolean
}

export interface SharedValue {
  visible: boolean
  content: unknown
}

export type ChangeValue = SectionRowValue | PageMetaValue | SharedValue | string[] | null

export interface PendingChange {
  id: string
  target: ChangeTarget
  /** what a reviewer reads in a list, e.g. “Opening banner on Home” */
  label: string
  authorId: string
  authorName: string
  status: ChangeStatus
  /** what was live when the editor started — the baseline that makes approval safe */
  before: ChangeValue
  after: ChangeValue
  createdAt: string
  updatedAt: string
  submittedAt?: string
  rejection?: { reason: string; byId: string; byName: string; at: string }
}

/** §10.1 — three different queue numbers, and the differences matter. */
export interface QueueCounts {
  /** submitted changes THIS person may act on (their own excluded unless super) */
  actionable: number
  /** their own drafts and sent-back work */
  mine: number
  /** everything submitted, regardless of who may act — the read-only number */
  submittedTotal: number
}

/* ------------------------------ the audit log ------------------------------ */

export type ActivityKind = 'content' | 'review' | 'people' | 'session'

export interface ActivityEvent {
  at: string
  kind: ActivityKind
  action: string
  actorId: string
  actorName: string
  label?: string
  detail?: string
}

/* --------------------------------- diffs --------------------------------- */

export interface DiffLeaf {
  path: string
  before: unknown
  after: unknown
}

/** What `page` responds with: the live truth plus everything pending on it. */
export interface PageEnvelope {
  page: import('@shared/content').StoredPage | null
  changes: PendingChange[]
}

export interface SharedEnvelope {
  block: StoredShared | null
  change: PendingChange | null
}
