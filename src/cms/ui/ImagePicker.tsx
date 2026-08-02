/**
 * "Change an image" is a path swap: editors pick from the pictures already on
 * the site, or add one — they never type a path. (design.md §10)
 */

import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Upload, X } from 'lucide-react'
import { listImages, uploadImage } from '../api'
import type { LibraryImage } from '../types'
import { Button, Mono, Notice } from './chrome'

export default function ImagePicker({
  value,
  onChange,
}: {
  value: string
  onChange: (src: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [images, setImages] = useState<LibraryImage[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open || images) return
    listImages().then(setImages, (err: Error) => setError(err.message))
  }, [open, images])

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
    setImages(null)
    onChange(result.src)
    setOpen(false)
  }

  return (
    <div>
      <div className="flex items-center gap-2.5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)]">
          {value ? (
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
                accept="image/*"
                hidden
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
              <Button size="sm" disabled={busy} onClick={() => fileRef.current?.click()}>
                <Upload size={13} /> {busy ? 'Adding…' : 'Add'}
              </Button>
              <Button variant="quiet" size="sm" onClick={() => setOpen(false)} aria-label="Close">
                <X size={14} />
              </Button>
            </div>
          </div>

          {error && <Notice tone="error">{error}</Notice>}

          {!images && !error && (
            <p className="text-[12px] text-[var(--cms-muted)]">Looking…</p>
          )}

          {images && images.length === 0 && (
            <p className="text-[12px] text-[var(--cms-muted)]">
              No pictures yet. Add one and it becomes available to every page.
            </p>
          )}

          {images && images.length > 0 && (
            <div className="grid max-h-64 grid-cols-3 gap-1.5 overflow-y-auto sm:grid-cols-5">
              {images.map((img) => (
                <button
                  key={img.src}
                  type="button"
                  onClick={() => {
                    onChange(img.src)
                    setOpen(false)
                  }}
                  title={img.src}
                  className={`overflow-hidden rounded-[var(--cms-radius)] border transition-colors ${
                    img.src === value
                      ? 'border-[var(--cms-accent)]'
                      : 'border-[var(--cms-line)] hover:border-[var(--cms-line-strong)]'
                  }`}
                >
                  <img src={img.src} alt="" loading="lazy" className="h-16 w-full object-cover" />
                  <span className="block truncate px-1 py-0.5 text-[10px] text-[var(--cms-muted)]">
                    {img.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
