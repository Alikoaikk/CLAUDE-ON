import { chmod, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let root: string
let activity: typeof import('./activity')

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'claude-on-activity-'))
  process.env.CMS_CONTENT_ROOT = root
  vi.resetModules()
  activity = await import('./activity')
})

afterEach(async () => {
  await chmod(root, 0o755).catch(() => {})
  await rm(root, { recursive: true, force: true })
})

const event = (over: Partial<Parameters<typeof activity.record>[0]> = {}) => ({
  kind: 'content' as const,
  action: 'content_live',
  actorId: 'u1',
  actorName: 'Sam',
  label: 'Hero on Home',
  ...over,
})

describe('the audit log', () => {
  it('records one JSON line per event, in a file named for the day', async () => {
    await activity.record(event({ at: '2026-08-20T10:00:00.000Z' }))
    await activity.record(event({ at: '2026-08-21T10:00:00.000Z', action: 'change_approved', kind: 'review' }))
    const files = await readdir(path.join(root, 'activity'))
    expect(files.sort()).toEqual(['2026-08-20.txt', '2026-08-21.txt'])
  })

  it('reads newest first, walking days backwards, and stops when it has enough', async () => {
    for (const day of ['18', '19', '20']) {
      await activity.record(event({ at: `2026-08-${day}T10:00:00.000Z`, label: `day ${day}` }))
    }
    const { events, nextDay } = await activity.readRecent({ limit: 2 })
    expect(events.map((e) => e.label)).toEqual(['day 20', 'day 19'])
    expect(nextDay).toBe('2026-08-18')

    const older = await activity.readRecent({ limit: 2, beforeDay: nextDay! })
    expect(older.events.map((e) => e.label)).toEqual(['day 18'])
  })

  it('filters by kind — sign-ins live apart from the work', async () => {
    await activity.record(event({ at: '2026-08-20T10:00:00.000Z' }))
    await activity.record(
      event({ at: '2026-08-20T10:01:00.000Z', kind: 'session', action: 'signed_in' }),
    )
    const work = await activity.readRecent({ limit: 10, kinds: ['content', 'review', 'people'] })
    expect(work.events).toHaveLength(1)
    const sessions = await activity.readRecent({ limit: 10, kinds: ['session'] })
    expect(sessions.events[0].action).toBe('signed_in')
  })

  it('a failure to record NEVER propagates — the log describes the work, it is not the work', async () => {
    // make the content root read-only so the append must fail
    await chmod(root, 0o555)
    await expect(activity.record(event())).resolves.toBeUndefined()
  })
})
