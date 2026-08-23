/**
 * Filesystem discipline — four properties, not an abstraction. (spec §4.3)
 *
 *   - writeJson is ATOMIC: fill a temp file, then `rename` over the target.
 *     `rename` within a directory is atomic on POSIX, so a reader sees either
 *     the old file or the complete new one — never a torn document, which for
 *     a content file would be the whole page gone, not one section.
 *   - readJson answers `null` for a missing file AND for invalid JSON alike.
 *   - serialise is THE write lock: every mutation is a read-modify-write of an
 *     entire file, and without serialisation two overlapping saves both read
 *     the same starting document and the second wins wholesale. It is a
 *     promise chain, not a real lock — a single Node process is all the
 *     mutual exclusion there is to have — and it is NOT reentrant: a job that
 *     calls serialise again waits for itself forever. That is why the store
 *     publishes *Unlocked primitives for the queue, which must write two
 *     files as one indivisible step.
 *   - appendLine is O_APPEND and lock-free: the kernel resolves offset and
 *     write in one step, so concurrent appends of short lines interleave as
 *     whole lines. The audit log writes this way so it never takes the CMS's
 *     busiest lock.
 *
 * canonicalJson sorts object keys all the way down. The approval queue
 * compares "what this was based on" against "what is live now", and
 * JSON.stringify orders keys by insertion — the same row rebuilt by a
 * different spread would compare as different and every approval would look
 * like a conflict.
 */

import { appendFile, mkdir, readdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

/* --------------------------------- json io --------------------------------- */

export async function writeJson(file: string, data: unknown): Promise<void> {
  // a fresh clone has no pending/ or activity/ directory — the first write makes it
  await mkdir(path.dirname(file), { recursive: true })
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

/** `null` for a missing file and for invalid JSON alike — both mean "no document". */
export async function readJson<T>(file: string): Promise<T | null> {
  let raw: string
  try {
    raw = await readFile(file, 'utf8')
  } catch {
    return null
  }
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export async function removeFile(file: string): Promise<boolean> {
  try {
    await unlink(file)
    return true
  } catch {
    return false
  }
}

/** The stems (`hero-10` from `hero-10.json`) of every JSON file in a directory. */
export async function listJsonStems(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir)
    return entries.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5))
  } catch {
    return []
  }
}

/* ------------------------------- append log ------------------------------- */

/** One O_APPEND syscall, no lock — short lines interleave as whole lines. */
export async function appendLine(file: string, line: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true })
  await appendFile(file, `${line}\n`, 'utf8')
}

export async function readLines(file: string): Promise<string[]> {
  try {
    const raw = await readFile(file, 'utf8')
    return raw.split('\n').filter((l) => l.trim() !== '')
  } catch {
    return []
  }
}

/* ------------------------------ the write lock ------------------------------ */

let writeQueue: Promise<unknown> = Promise.resolve()

export function serialise<T>(job: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(job, job)
  // one failure can't wedge the queue
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  )
  return run
}

/* ----------------------------- canonical JSON ----------------------------- */

function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys)
  if (typeof v === 'object' && v !== null) {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(v as Record<string, unknown>).sort()) {
      const value = (v as Record<string, unknown>)[key]
      if (value !== undefined) out[key] = sortKeys(value)
    }
    return out
  }
  return v
}

/** Keys sorted all the way down, so equal values stringify equally. */
export const canonicalJson = (v: unknown): string => JSON.stringify(sortKeys(v))

export const sameJson = (a: unknown, b: unknown): boolean => canonicalJson(a) === canonicalJson(b)
