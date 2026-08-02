/**
 * Sections preview by **rendering for real**, not by a hand-drawn sketch.
 *
 * A frame, because sections own fixed-position motion, scroll behaviour and a
 * WebGL canvas that would otherwise drive the editor's own document — and
 * because inside a frame a section meets the same root layout, fonts and tokens
 * the public site gives it.
 *
 * Frames start loading a screen and a half early; scroll-sequence sections opt
 * out (`noLivePreview`) in favour of a static note. (design.md §9)
 */

import { useEffect, useRef, useState } from 'react'
import type { SectionType } from '@shared/content'
import { SECTION_FIELDS } from '../fields'

/** The frame renders at this logical width, then scales down to fit. */
const FRAME_WIDTH = 1280

export default function LivePreview({
  type,
  content,
  height = 420,
}: {
  type: SectionType
  content: unknown
  height?: number
}) {
  const meta = SECTION_FIELDS[type]
  const holderRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [near, setNear] = useState(false)
  const [scale, setScale] = useState(1)
  const [ready, setReady] = useState(false)

  // start loading a screen and a half early
  useEffect(() => {
    const el = holderRef.current
    if (!el || near) return
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setNear(true),
      { rootMargin: '150% 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [near])

  // scale the 1280px frame down to whatever width the editor gives it
  useEffect(() => {
    const el = holderRef.current
    if (!el) return
    const measure = () => setScale(el.clientWidth / FRAME_WIDTH)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // push content into the frame as you type — unsaved edits included
  useEffect(() => {
    if (!ready) return
    frameRef.current?.contentWindow?.postMessage({ source: 'cms-preview', type, content }, '*')
  }, [ready, type, content])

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

  return (
    <div
      ref={holderRef}
      className="overflow-hidden rounded-[var(--cms-radius)] border border-[var(--cms-line)] bg-[var(--cms-sunken)]"
      style={{ height: height * scale }}
    >
      {near ? (
        <iframe
          ref={frameRef}
          src="/preview"
          title="Live preview"
          onLoad={() => setReady(true)}
          // the preview is our own page; it needs scripts and same-origin to
          // receive posted content, but nothing beyond that
          sandbox="allow-scripts allow-same-origin"
          className="origin-top-left border-0"
          style={{
            width: FRAME_WIDTH,
            height,
            transform: `scale(${scale})`,
            pointerEvents: 'none',
          }}
        />
      ) : (
        <div className="h-full w-full bg-[var(--cms-sunken)]" />
      )}
    </div>
  )
}
