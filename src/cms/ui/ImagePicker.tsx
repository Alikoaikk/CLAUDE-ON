/**
 * "Change an image" is a path swap: editors pick from the pictures already on
 * the site, or send one from their computer — they never type a path, because
 * a mistyped path is the one thing here that fails silently. Opens **in
 * place**, not in a modal: this is a field inside a form, not an interruption
 * to it. (design.md §10)
 *
 * The library is shared across every picker on the screen, so a picture
 * uploaded in one field appears in every other field's picker immediately —
 * before any save or reload.
 */

import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Upload, X } from 'lucide-react'
import { listImages, uploadImage } from '../api'
import type { LibraryImage } from '../types'
import { Button, Mono, Notice } from './chrome'

/** One library for the whole screen. */
let cache: LibraryImage[] | null = null
const LIBRARY_EVENT = 'cms:library-changed'

function rememberUpload(image: LibraryImage) {
  cache = [image, ...(cache ?? [])]
  window.dispatchEvent(new CustomEvent(LIBRARY_EVENT))
}

const formatBytes = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`

/** `/uploads/hero.png` → `uploads`; `/logo.png` → `pictures` */
function folderOf(src: string): string {
  const parts = src.split('/').filter(Boolean)
  return parts.length > 1 ? parts.slice(0, -1).join('/') : 'pictures'
}

const VIDEO_RE = /\.(mp4|webm)$/i

export default function ImagePicker({
  value,
  onChange,
  accept = 'image',
}: {
  value: string
  onChange: (src: string) => void
  /** the library holds both; a field asks for one kind */
  accept?: 'image' | 'video'
}) {
  const [open, setOpen] = useState(false)
  const [images, setImages] = useState<LibraryImage[] | null>(cache)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    listImages().then(
      (list) => {
        cache = list
        setImages(list)
      },
      (err: Error) => setError(err.message),
    )
  }, [open])

  // another picker on this screen changed the library — show its picture too
  useEffect(() => {
    const refresh = () => setImages(cache)
    window.addEventListener(LIBRARY_EVENT, refresh)
    return () => window.removeEventListener(LIBRARY_EVENT, refresh)
  }, [])

  async function onFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    setError(null)
    // never throws: a 40 MB photo gets a sentence, not a crashed form
    const result = await uploadImage(file).catch((err: Error) => ({ ok: false, error: err.message }))
    setBusy(false)
    if (!result.ok || !('src' in result) || !result.src) {
      setError(result.error ?? 'That picture could not be added.')
      return
    }
    rememberUpload({ src: result.src, name: result.src.split('/').pop() ?? file.name, bytes: file.size })
    onChange(result.src)
    setOpen(false)
  }

  const wanted = (images ?? []).filter((img) =>
    accept === 'video' ? VIDEO_RE.test(img.src) : !VIDEO_RE.test(img.src),
  )
  const groups = new Map<string, LibraryImage[]>()
  for (const img of wanted) {
    const folder = folderOf(img.src)
    if (!groups.has(folder)) groups.set(folder, [])
    groups.get(folder)!.push(img)
  }
  // the editor's own pictures first, then the site's, alphabetically
  const folders = [...groups.keys()].sort((a, b) =>
    a === 'uploads' ? -1 : b === 'uploads' ? 1 : a.localeCompare(b),
  )

  return (
    <div>
      <div className="flex items-center gap-2.5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)]">
          {value && VIDEO_RE.test(value) ? (
            <video src={value} muted className="h-full w-full object-cover" />
          ) : value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={16} className="text-[var(--cms-faint)]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate">
            <Mono>{value || 'No picture chosen'}</Mono>
          </p>
          <div className="mt-1.5 flex gap-1.5">
            <Button size="sm" onClick={() => setOpen((v) => !v)}>
              {open ? 'Close' : value ? 'Change' : 'Choose picture'}
            </Button>
            {value && (
              <Button variant="quiet" size="sm" onClick={() => onChange('')}>
                Remove
              </Button>
            )}
          </div>
        </div>
      </div>

      {open && (
        <div className="mt-2 rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)] p-3">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <p className="text-[12px] font-medium text-[var(--cms-ink)]">Pictures on this site</p>
            <div className="flex items-center gap-1.5">
              <input
                ref={fileRef}
                type="file"
                accept={accept === 'video' ? 'video/mp4,video/webm' : 'image/*'}
                hidden
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
              <Button size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
                <Upload size={13} /> {busy ? 'Sending…' : 'Send from computer'}
              </Button>
              <Button variant="quiet" size="sm" onClick={() => setOpen(false)} aria-label="Close">
                <X size={14} />
              </Button>
            </div>
          </div>

          {error && <Notice tone="error">{error}</Notice>}

          {!images && !error && <p className="text-[12px] text-[var(--cms-muted)]">Looking…</p>}

          {images && wanted.length === 0 && (
            <p className="text-[12px] text-[var(--cms-muted)]">
              {accept === 'video'
                ? 'No videos yet. Send an MP4 or WEBM and it becomes available everywhere.'
                : 'No pictures yet. Send one and it becomes available to every page.'}
            </p>
          )}

          {images && wanted.length > 0 && (
            <div className="cms-scroll max-h-72 space-y-3 overflow-y-auto overscroll-contain">
              {folders.map((folder) => (
                <div key={folder}>
                  <p className="mb-1.5 text-[10px] font-semibold tracking-[0.08em] text-[var(--cms-faint)] uppercase">
                    {folder}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                    {groups.get(folder)!.map((img) => (
                      <button
                        key={img.src}
                        type="button"
                        onClick={() => {
                          onChange(img.src)
                          setOpen(false)
                        }}
                        title={`${img.name} — ${formatBytes(img.bytes)}`}
                        className={`overflow-hidden rounded-[var(--cms-radius)] border transition-colors ${
                          img.src === value
                            ? 'border-[var(--cms-accent)]'
                            : 'border-[var(--cms-line)] hover:border-[var(--cms-line-strong)]'
                        }`}
                      >
                        {VIDEO_RE.test(img.src) ? (
                          <video src={img.src} muted className="h-16 w-full object-cover" />
                        ) : (
                          <img src={img.src} alt="" loading="lazy" className="h-16 w-full object-cover" />
                        )}
                        <span className="block truncate px-1 pt-0.5 text-[10px] text-[var(--cms-muted)]">
                          {img.name}
                        </span>
                        <span className="block px-1 pb-0.5 text-left text-[9px] text-[var(--cms-faint)]">
                          {formatBytes(img.bytes)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
