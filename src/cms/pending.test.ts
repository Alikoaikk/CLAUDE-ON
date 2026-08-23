import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Actor } from './roles'
import type { ChangeTarget, SectionRowValue } from './types'

let root: string
let pending: typeof import('./pending')
let store: typeof import('./store')

const editor: Actor = { id: 'e1', username: 'sam', name: 'Sam Editor', roles: ['editor'] }
const editor2: Actor = { id: 'e2', username: 'kim', name: 'Kim Editor', roles: ['editor'] }
const reviewer: Actor = { id: 'r1', username: 'ray', name: 'Ray Reviewer', roles: ['authorizer'] }
const both: Actor = { id: 'e1', username: 'sam', name: 'Sam Both', roles: ['authorizer', 'editor'] }
const superUser: Actor = { id: 's1', username: 'boss', name: 'The Boss', roles: ['super_admin'] }

const heroRow = (title: string, visible = true) => ({
  id: 'hero-10',
  type: 'hero',
  sort_order: 10,
  visible,
  content: { title },
})

async function seedPage(slug: string, sections: unknown[] = [], published = true) {
  await writeFile(
    path.join(root, 'pages', `${slug}.json`),
    JSON.stringify({ slug, title: slug, description: '', published, sections }, null, 2),
  )
}

const target: ChangeTarget = { kind: 'section', slug: 'home', sectionId: 'hero-10' }
const row = (title: string, visible = true): SectionRowValue => ({
  id: 'hero-10',
  type: 'hero',
  visible,
  content: { title },
})

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'claude-on-pending-'))
  await mkdir(path.join(root, 'pages'), { recursive: true })
  await mkdir(path.join(root, 'shared'), { recursive: true })
  // deliberately NO pending/ directory: a fresh clone has none, and the first
  // staged change must create it rather than fail
  process.env.CMS_CONTENT_ROOT = root
  vi.resetModules()
  pending = await import('./pending')
  store = await import('./store')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('one record per thing, not per edit', () => {
  it('six saves before submitting leave ONE change, with the FIRST baseline', async () => {
    await seedPage('home', [heroRow('Original')])
    for (let i = 1; i <= 6; i++) {
      const staged = await pending.stageChange({
        target,
        label: 'Hero on home',
        actor: editor,
        liveValue: row('Original'),
        after: row(`Attempt ${i}`),
      })
      expect(staged.ok).toBe(true)
    }
    const changes = await pending.listChanges()
    expect(changes).toHaveLength(1)
    expect((changes[0].before as SectionRowValue).content).toEqual({ title: 'Original' })
    expect((changes[0].after as SectionRowValue).content).toEqual({ title: 'Attempt 6' })
  })

  it('an edit back to what is live DELETES the record — an empty diff is not honest', async () => {
    await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Original'),
      after: row('Changed'),
    })
    const back = await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Original'),
      after: row('Original'),
    })
    expect(back.ok && back.outcome === 'withdrawn-to-nothing').toBe(true)
    expect(await pending.listChanges()).toHaveLength(0)
  })

  it('editing a REJECTED change starts again from what is live now', async () => {
    await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Original'),
      after: row('Attempt'),
    })
    await pending.submitChange(target, editor)
    await pending.rejectChange(target, reviewer, 'Not like that')

    // live moved on since the first attempt
    const staged = await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Meanwhile'),
      after: row('Attempt two'),
    })
    expect(staged.ok).toBe(true)
    const change = await pending.getChange(target)
    expect(change?.status).toBe('draft')
    expect((change?.before as SectionRowValue).content).toEqual({ title: 'Meanwhile' })
    expect(change?.rejection).toBeUndefined()
  })
})

describe('locking — one rule, no theft', () => {
  it('a thing with an unapproved change is locked to everyone but its author', async () => {
    await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Original'),
      after: row('Sam’s work'),
    })
    const second = await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor2,
      liveValue: row('Original'),
      after: row('Kim’s work'),
    })
    expect(second.ok).toBe(false)
    // Sam's work and baseline both survive
    expect(((await pending.getChange(target))?.after as SectionRowValue).content).toEqual({
      title: 'Sam’s work',
    })
  })

  it('a SUBMITTED change is locked even to its author — withdraw first', async () => {
    await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Original'),
      after: row('Done I think'),
    })
    await pending.submitChange(target, editor)
    const more = await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Original'),
      after: row('One more thing'),
    })
    expect(more.ok).toBe(false)

    await pending.withdrawChange(target, editor)
    const afterWithdraw = await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Original'),
      after: row('One more thing'),
    })
    expect(afterWithdraw.ok).toBe(true)
  })

  it('a Super User clears somebody else’s lock by discarding, never by editing over it', async () => {
    await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: row('Original'),
      after: row('Sam’s work'),
    })
    expect(pending.lockState(await pending.getChange(target), superUser).locked).toBe(true)
    const discarded = await pending.discardChange(target, superUser)
    expect(discarded.ok).toBe(true)
    expect(await pending.getChange(target)).toBeNull()
  })
})

describe('approval — under one lock', () => {
  beforeEach(async () => {
    await seedPage('home', [heroRow('Original')])
    await pending.stageChange({
      target,
      label: 'Hero on home',
      actor: editor,
      liveValue: pending.rowValue(heroRow('Original') as never),
      after: row('Approved words'),
    })
    await pending.submitChange(target, editor)
  })

  it('applies the after, preserves the row’s position, and deletes the record', async () => {
    const result = await pending.approveChange(target, reviewer)
    expect(result.ok).toBe(true)
    const page = await store.getStoredPage('home')
    expect(page?.sections[0].content).toEqual({ title: 'Approved words' })
    expect(page?.sections[0].sort_order).toBe(10)
    expect(await pending.getChange(target)).toBeNull()
  })

  it('a STALE change is refused, never re-applied', async () => {
    // somebody else moved the live version in the meantime
    await store.updateSectionContent('home', 'hero-10', { title: 'Moved meanwhile' })
    const result = await pending.approveChange(target, reviewer)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.code).toBe('stale')
    // live untouched, record kept for the reviewer to send back
    const page = await store.getStoredPage('home')
    expect(page?.sections[0].content).toEqual({ title: 'Moved meanwhile' })
    expect(await pending.getChange(target)).not.toBeNull()
  })

  it('approving your own work is refused for a both-roles holder; a Super User may decide it', async () => {
    const own = await pending.approveChange(target, both) // both.id === editor.id
    expect(own.ok).toBe(false)
    expect(!own.ok && own.code).toBe('own-work')

    // somebody else's work decides fine — the refusal was about identity
    const bySuper = await pending.approveChange(target, superUser)
    expect(bySuper.ok).toBe(true)
  })

  it('what the change edits can be GONE — its own answer, not a crash', async () => {
    await store.deleteSection('home', 'hero-10')
    // deleting the row leaves live = null, which is a real value: before was a
    // row, so this reads as stale… unless the page itself is gone
    await rm(path.join(root, 'pages', 'home.json'))
    const result = await pending.approveChange(target, reviewer)
    expect(result.ok).toBe(false)
    expect(!result.ok && result.code).toBe('gone')
  })

  it('a deletion change removes the row on approval', async () => {
    await pending.withdrawChange(target, editor)
    await pending.stageChange({
      target,
      label: 'Delete hero on home',
      actor: editor,
      liveValue: pending.rowValue(heroRow('Original') as never),
      after: null,
    })
    await pending.submitChange(target, editor)
    const result = await pending.approveChange(target, reviewer)
    expect(result.ok).toBe(true)
    expect((await store.getStoredPage('home'))?.sections).toHaveLength(0)
  })
})

describe('a super user CAN approve their own work', () => {
  it('one click, and it lands', async () => {
    await seedPage('home', [heroRow('Original')])
    const t: ChangeTarget = { kind: 'section', slug: 'home', sectionId: 'hero-10' }
    await pending.stageChange({
      target: t,
      label: 'Hero on home',
      actor: superUser,
      liveValue: pending.rowValue(heroRow('Original') as never),
      after: row('The boss’s words'),
    })
    await pending.submitChange(t, superUser)
    const result = await pending.approveChange(t, superUser)
    expect(result.ok).toBe(true)
    expect((await store.getStoredPage('home'))?.sections[0].content).toEqual({
      title: 'The boss’s words',
    })
  })
})

describe('order changes', () => {
  it('approving a reorder renumbers by tens in the approved order', async () => {
    await seedPage('home', [heroRow('One'), { ...heroRow('Two'), id: 'hero-20', sort_order: 20 }])
    const t: ChangeTarget = { kind: 'order', slug: 'home' }
    await pending.stageChange({
      target: t,
      label: 'Running order of home',
      actor: editor,
      liveValue: ['hero-10', 'hero-20'],
      after: ['hero-20', 'hero-10'],
    })
    await pending.submitChange(t, editor)
    const result = await pending.approveChange(t, reviewer)
    expect(result.ok).toBe(true)
    const page = await store.getStoredPage('home')
    expect(page?.sections.map((s) => s.id)).toEqual(['hero-20', 'hero-10'])
  })
})

describe('the queue guards what the public can see, and nothing else', () => {
  it('an unpublished page is a private workspace', () => {
    expect(pending.sectionChangeIsPublic(false, row('a'), row('b'))).toBe(false)
  })

  it('a hidden block on a live page is likewise private', () => {
    expect(pending.sectionChangeIsPublic(true, row('a', false), row('b', false))).toBe(false)
  })

  it('un-hiding carries its content past the reviewer', () => {
    expect(pending.sectionChangeIsPublic(true, row('a', false), row('a', true))).toBe(true)
  })

  it('deleting a visible block on a live page always queues', () => {
    expect(pending.sectionChangeIsPublic(true, row('a', true), null)).toBe(true)
  })

  it('publishing an unpublished page queues — the flagship flow', () => {
    expect(pending.pageChangeIsPublic(false, true)).toBe(true)
    expect(pending.pageChangeIsPublic(false, false)).toBe(false)
  })

  it('a hidden site menu edits freely; a visible one queues', () => {
    expect(pending.sharedChangeIsPublic(false, false)).toBe(false)
    expect(pending.sharedChangeIsPublic(true, true)).toBe(true)
    // switching it ON is itself public
    expect(pending.sharedChangeIsPublic(false, true)).toBe(true)
  })

  it('a reorder is public only when a moved row is visible', async () => {
    await seedPage('home', [
      heroRow('One', false),
      { ...heroRow('Two', false), id: 'hero-20', sort_order: 20 },
      { ...heroRow('Three', true), id: 'hero-30', sort_order: 30 },
    ])
    const page = (await store.getStoredPage('home'))!
    // swapping the two hidden rows changes nothing public
    expect(pending.orderChangeIsPublic(page, ['hero-20', 'hero-10', 'hero-30'])).toBe(false)
    // moving the visible one does
    expect(pending.orderChangeIsPublic(page, ['hero-30', 'hero-10', 'hero-20'])).toBe(true)
  })
})

describe('queue counts — three numbers, three meanings', () => {
  it('actionable excludes your own; mine counts all your unapproved work', async () => {
    const t2: ChangeTarget = { kind: 'section', slug: 'home', sectionId: 'hero-20' }
    await pending.stageChange({
      target,
      label: 'A',
      actor: editor,
      liveValue: row('x'),
      after: row('y'),
    })
    await pending.submitChange(target, editor)
    await pending.stageChange({
      target: t2,
      label: 'B',
      actor: reviewer,
      liveValue: row('x'),
      after: row('z'),
    })
    await pending.submitChange(t2, reviewer)

    const forReviewer = await pending.queueCounts(reviewer)
    expect(forReviewer.submittedTotal).toBe(2)
    expect(forReviewer.actionable).toBe(1) // their own excluded
    expect(forReviewer.mine).toBe(1)

    const forSuper = await pending.queueCounts(superUser)
    expect(forSuper.actionable).toBe(2) // a super may decide anything
  })
})
