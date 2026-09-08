/**
 * Sections preview by **rendering for real**, not by a hand-drawn sketch — a
 * real preview cannot drift from the design.
 *
 * A frame, because sections own fixed-position motion, scroll behaviour and a
 * WebGL canvas that would otherwise drive the editor's own document — and
 * because inside a frame a section meets the same root layout, fonts and
 * tokens the public site gives it. It renders at a fixed 1280px logical width
 * and is scaled down, so the editor sees a small photograph of the real band
 * with desktop proportions, not a phone-width version, which is a different
 * design.
 *
 * Two races this component exists to not have (spec §11.3):
 *   - the iframe can finish loading before React attaches onLoad, so "ready"
 *     never flips — the FRAME ASKS (posts `cms-preview-ready`) and the editor
 *     answers the frame that asked; waiting to be asked cannot race;
 *   - `load` fires when scripts have run, not when the listener exists, so a
 *     first post can vanish — same fix.
 *
 * Redraws are debounced ~120ms: a redraw is felt in the FORM when a heavy
 * band repaints on every keystroke, stealing the main thread from the field
 * being typed into.
 *
 * The frame's HEIGHT is as load-bearing as its width. A frame is a viewport, so
 * a band drawn in a 260px-tall one is that band on a 1280×260 screen — and a
 * hero that says `min-h-screen` obediently became a 260px letterbox with its
 * type crushed into it. That is not what the page looks like; it is what the
 * preview looked like. Frames are an ordinary desktop window tall by default,
 * which is the shape every band was designed against.
 */

import { useEffect, useRef, useState } from 'react'
import type { SectionType } from '@shared/content'
import { SECTION_FIELDS } from '../fields'

/** The frame renders at this logical width, then scales down to fit. */
export const FRAME_WIDTH = 1280

/**
 * And this logical height, unless told otherwise: an ordinary desktop window.
 *
 * In `follow` mode it is only the opening guess, and a shorter band shrinks to
 * its own height — but a full-height band reports back exactly the viewport it
 * was handed, so for those the guess is the answer.
 */
export const FRAME_HEIGHT = 720

/** Ignore height chatter smaller than this, in frame pixels. */
const DEADBAND = 8

const DEBOUNCE_MS = 120

export default function LivePreview({
  type,
  content,
  background,
  reveal,
  height = FRAME_HEIGHT,
  follow = false,
  eager = false,
}: {
  type: SectionType
  content: unknown
  /** row properties, so the preview shows the band exactly as it would paint */
  background?: string
  reveal?: boolean
  /** the frame's logical height; in `follow` mode, just the opening guess */
  height?: number
  /** track the section's real height, reported back by the frame */
  follow?: boolean
  /** skip the near-viewport gate (the full-screen dialog is always in view) */
  eager?: boolean
}) {
  const meta = SECTION_FIELDS[type]
  const holderRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [near, setNear] = useState(eager)
  const [scale, setScale] = useState(0)
  const [ready, setReady] = useState(false)
  const [measured, setMeasured] = useState<number | null>(null)

  // the latest content, for answering the frame's ask without re-subscribing
  const latest = useRef({ type, content, background, reveal })
  useEffect(() => {
    latest.current = { type, content, background, reveal }
  })

  // start loading a screen and a half early — native loading="lazy" waits
  // until a frame is almost in view, which reads as scrolling into empty boxes
  useEffect(() => {
    const el = holderRef.current
    if (!el || near) return
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setNear(true),
      { rootMargin: '1200px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [near])

  // scale is measured, not assumed: the same component serves a 240px menu
  // card and an 800px edit panel
  useEffect(() => {
    const el = holderRef.current
    if (!el) return
    const measure = () => setScale(el.clientWidth / FRAME_WIDTH)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // THE FRAME ASKS; the editor answers the frame that asked (and only it)
  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return
      if (event.source !== frameRef.current?.contentWindow) return
      const data = event.data as { source?: string; height?: number } | undefined
      if (data?.source === 'cms-preview-ready') {
        setReady(true)
        frameRef.current?.contentWindow?.postMessage(
          { source: 'cms-preview', ...latest.current },
          window.location.origin,
        )
      }
      if (follow && data?.source === 'cms-preview-size' && typeof data.height === 'number') {
        const next = Math.max(120, Math.min(2400, Math.round(data.height)))
        setMeasured((prev) => (prev !== null && Math.abs(prev - next) < DEADBAND ? prev : next))
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [follow])

  // push edits into the frame as the editor types — debounced, so a heavy
  // band never repaints on every keystroke
  useEffect(() => {
    if (!ready) return
    const timer = setTimeout(() => {
      frameRef.current?.contentWindow?.postMessage(
        { source: 'cms-preview', type, content, background, reveal },
        window.location.origin,
      )
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [ready, type, content, background, reveal])

  if (meta.noLivePreview) {
    return (
      <div
        className="flex items-center justify-center rounded-[var(--cms-radius)] border border-dashed border-[var(--cms-line-strong)] bg-[var(--cms-sunken)] px-6 py-8 text-center"
        style={{ minHeight: 140 }}
      >
        <p className="max-w-sm text-[12px] leading-relaxed text-[var(--cms-muted)]">
          This block animates as the page scrolls, so it can’t be shown in a small preview.{' '}
          <strong className="font-medium text-[var(--cms-ink)]">View the page</strong> to see it move.
        </p>
      </div>
    )
  }

  const frameHeight = follow ? (measured ?? height) : height

  return (
    <div
      ref={holderRef}
      className="relative overflow-hidden rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)]"
      // aspect-ratio sizes the box from its own width during the first layout —
      // before anything loads — which is what stops the cards shaking
      style={{ aspectRatio: `${FRAME_WIDTH} / ${frameHeight}` }}
    >
      {/* a pulse stands in until the frame has drawn — behind it, not swapped
          for it, so nothing moves when the real thing arrives */}
      {!ready && <div className="absolute inset-0 animate-pulse bg-[var(--cms-line)]/40" aria-hidden />}
      {near && scale > 0 && (
        <iframe
          ref={frameRef}
          src="/preview"
          title="Preview"
          // our own page: scripts + same-origin so posted content arrives,
          // nothing beyond that
          sandbox="allow-scripts allow-same-origin"
          // nothing in a preview is usable — it is a picture of the section
          tabIndex={-1}
          aria-hidden="true"
          className="absolute top-0 left-0 origin-top-left border-0"
          style={{
            width: FRAME_WIDTH,
            height: frameHeight,
            transform: `scale(${scale})`,
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  )
}
