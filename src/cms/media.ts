/**
 * The picture library, and the only module that knows where pictures live.
 *
 * The library **is** the files under `public/` — listing the directory is
 * listing the library; there is no index to keep in step. A component's `src`
 * is the path the browser asks for, so "change an image" is a path swap:
 * editors pick from a picker, they never type a path. (design.md §10)
 */

import { readdir, rename, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { LibraryImage } from './types'

const PUBLIC_DIR = process.env.CMS_PUBLIC_ROOT ?? path.join(process.cwd(), 'public')
const UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads')

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif']
/**
 * Only what a browser will actually render. `.mov` is refused by name: it is
 * what a phone hands you, and outside one browser it will not play — listing
 * it means an editor uploads a file, picks it, and gets a black rectangle.
 * A silent failure is the one kind this picker exists to prevent.
 */
const VIDEO_EXTENSIONS = ['.mp4', '.webm']

/**
 * Strip directories and unsafe characters. A filename is always a single
 * segment — `../../etc/passwd` becomes `etc-passwd`.
 */
export function safeFileName(name: string): string {
  const base = path.basename(name)
  const ext = path.extname(base).toLowerCase()
  const stem = base
    .slice(0, base.length - ext.length)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 80)
  const keepExt = IMAGE_EXTENSIONS.includes(ext) || VIDEO_EXTENSIONS.includes(ext)
  return `${stem || 'image'}${keepExt ? ext : ''}`
}

export const isImageFile = (name: string): boolean =>
  IMAGE_EXTENSIONS.includes(path.extname(name).toLowerCase())

export const isVideoFile = (name: string): boolean =>
  VIDEO_EXTENSIONS.includes(path.extname(name).toLowerCase())

export const isMediaFile = (name: string): boolean => isImageFile(name) || isVideoFile(name)

/** Every picture under `public/`, newest-looking directories first. */
export async function listImages(): Promise<LibraryImage[]> {
  const out: LibraryImage[] = []

  async function walk(dir: string, prefix: string, depth: number): Promise<void> {
    if (depth > 4) return
    let entries: import('node:fs').Dirent[]
    try {
      entries = await readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name)
      const url = `${prefix}/${entry.name}`
      if (entry.isDirectory()) {
        await walk(full, url, depth + 1)
      } else if (isMediaFile(entry.name)) {
        const info = await stat(full).catch(() => null)
        out.push({ src: url, name: entry.name, bytes: info?.size ?? 0 })
      }
    }
  }

  await walk(PUBLIC_DIR, '', 0)
  return out.sort((a, b) => a.src.localeCompare(b.src))
}

export class UploadError extends Error {}

/**
 * Uploads land in `public/uploads/`, kept apart from the site's own art so an
 * editor can't overwrite it. Colliding names get a number rather than
 * replacing the existing picture, and the write is the same temp-then-rename
 * as the store's.
 */
export async function saveUpload(filename: string, data: Buffer): Promise<string> {
  if (data.byteLength === 0) throw new UploadError('That file was empty.')
  if (data.byteLength > MAX_UPLOAD_BYTES) {
    const mb = (data.byteLength / 1024 / 1024).toFixed(1)
    throw new UploadError(`That picture is ${mb} MB — the limit is 8 MB.`)
  }
  if (path.extname(filename).toLowerCase() === '.mov') {
    throw new UploadError(
      'That video is a .mov, which most browsers won’t play. Export it as MP4 or WEBM and send that instead.',
    )
  }
  if (!isMediaFile(filename)) {
    throw new UploadError(
      'That file isn’t a picture or a video. Use PNG, JPG, GIF, WEBP, SVG, AVIF, MP4 or WEBM.',
    )
  }

  const safe = safeFileName(filename)
  const ext = path.extname(safe)
  const stem = safe.slice(0, safe.length - ext.length)

  let candidate = safe
  for (let n = 2; n < 500; n++) {
    const exists = await stat(path.join(UPLOADS_DIR, candidate)).then(
      () => true,
      () => false,
    )
    if (!exists) break
    candidate = `${stem}-${n}${ext}`
  }

  const target = path.join(UPLOADS_DIR, candidate)
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`
  try {
    await writeFile(tmp, data)
    await rename(tmp, target)
  } catch (err) {
    await unlink(tmp).catch(() => {})
    throw err
  }

  return `/uploads/${candidate}`
}

export { UPLOADS_DIR, PUBLIC_DIR }
