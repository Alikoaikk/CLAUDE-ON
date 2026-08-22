/**
 * The audit log. The queue answers "what is waiting"; it cannot answer "what
 * happened", because approving a change deletes it. This is the CMS's memory.
 *
 *   - One line of JSON per event, APPENDED, to a file named for the day
 *     (`content/activity/2026-08-22.txt`). O_APPEND takes no lock and one
 *     syscall; a JSON-array log would re-read and rewrite itself on every
 *     click — quadratic, on the CMS's busiest path.
 *   - Nothing updates or deletes an event. An audit trail you can edit is a
 *     diary.
 *   - One file per day sorts chronologically: a screen showing the last sixty
 *     events walks days backwards and stops when it has enough. Deleting old
 *     days is the only pruning anyone needs.
 *   - `.txt` because it is meant to be opened — each line is still one JSON
 *     object so the screen can read it back without trusting free text.
 *   - `record()` swallows every error: a full disk must never turn a
 *     successful save into a failed one. The log describes the work; it is
 *     not the work.
 *   - GITIGNORED: it records the site being operated, grows on every click,
 *     and would leave the working tree permanently dirty.
 */

import path from 'node:path'
import { readdir } from 'node:fs/promises'
import { appendLine, readLines } from './files'
import type { ActivityEvent, ActivityKind } from './types'

const DIR = () =>
  path.join(process.env.CMS_CONTENT_ROOT ?? path.join(process.cwd(), 'content'), 'activity')

const dayOf = (iso: string) => iso.slice(0, 10)
const fileFor = (day: string) => path.join(DIR(), `${day}.txt`)

/** Coarse verbs, grouped into kinds — the real question is "show me everything
 *  anyone published", not "show me content_live". */
export async function record(
  event: Omit<ActivityEvent, 'at'> & { at?: string },
): Promise<void> {
  try {
    const at = event.at ?? new Date().toISOString()
    await appendLine(fileFor(dayOf(at)), JSON.stringify({ ...event, at }))
  } catch {
    /* a lost line is lost silently; the alternative is an editor's afternoon lost loudly */
  }
}

export async function listDays(): Promise<string[]> {
  try {
    const files = await readdir(DIR())
    return files
      .filter((f) => f.endsWith('.txt'))
      .map((f) => f.slice(0, -4))
      .sort()
      .reverse() // newest day first
  } catch {
    return []
  }
}

/**
 * The most recent events, newest first, walking days backwards and stopping
 * as soon as it has enough — it never opens last month's files.
 *
 * Sign-ins live apart from the main feed: arriving and leaving is not an
 * edit, it happens far more often, and a log where every approval sits three
 * rows below somebody's morning sign-in is a log nobody scrolls.
 */
export async function readRecent(options: {
  limit: number
  kinds?: ActivityKind[]
  beforeDay?: string
}): Promise<{ events: ActivityEvent[]; nextDay: string | null }> {
  const wanted = new Set(options.kinds ?? [])
  // `beforeDay` is the continuation handle handed back last time: the first
  // day NOT yet read, so the walk resumes from it inclusively
  const days = (await listDays()).filter((d) => !options.beforeDay || d <= options.beforeDay)

  const events: ActivityEvent[] = []
  let nextDay: string | null = null

  for (const [i, day] of days.entries()) {
    const lines = await readLines(fileFor(day))
    for (const line of lines.reverse()) {
      try {
        const event = JSON.parse(line) as ActivityEvent
        if (wanted.size > 0 && !wanted.has(event.kind)) continue
        events.push(event)
      } catch {
        /* a mangled line is skipped, never fatal */
      }
    }
    if (events.length >= options.limit) {
      nextDay = days[i + 1] ?? null
      break
    }
  }

  return { events: events.slice(0, options.limit), nextDay }
}
