/**
 * The page inside every preview frame.
 *
 * It renders one section with its **real component**, through the same
 * validator the site runs — so a block that wouldn't appear on the page
 * doesn't appear in its preview either. Content arrives by postMessage from
 * the editor, origin-checked, and redraws as the editor types; the frame
 * reports its real height back so the edit screen's panel can follow it.
 */

import { useEffect, useRef, useState } from 'react'
import { SECTION_SURFACES } from '@shared/content'
import type { Section, SectionSurface, SectionType } from '@shared/content'
import { parseContent } from '@cms/content'
import SectionList from '@shared/SectionList'

interface Message {
  source: 'cms-preview'
  type: SectionType
  content: unknown
  background?: string
  reveal?: boolean
}

export default function PreviewPage() {
  const [section, setSection] = useState<Section | null>(null)
  const [invalid, setInvalid] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      // only the editor on this same origin may drive the preview
      if (event.origin !== window.location.origin) return
      const data = event.data as Message | undefined
      if (data?.source !== 'cms-preview') return

      const content = parseContent(data.type, data.content)
      if (content === null) {
        setSection(null)
        setInvalid(true)
        return
      }
      setInvalid(false)
      setSection({
        id: 'preview',
        type: data.type,
        sort_order: 0,
        visible: true,
        // same rule as the validator: an unrecognised surface is no surface
        ...(SECTION_SURFACES.includes(data.background as SectionSurface)
          ? { background: data.background as SectionSurface }
          : {}),
        ...(data.reveal === false ? { reveal: false } : {}),
        content,
      } as Section)
    }

    window.addEventListener('message', onMessage)
    // tell the editor the frame is listening
    window.parent?.postMessage({ source: 'cms-preview-ready' }, window.location.origin)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  // report the rendered height so the editor's panel can follow it
  useEffect(() => {
    const el = bodyRef.current
    if (!el || !section) return
    const report = () =>
      window.parent?.postMessage(
        { source: 'cms-preview-size', height: el.offsetHeight },
        window.location.origin,
      )
    report()
    const observer = new ResizeObserver(report)
    observer.observe(el)
    return () => observer.disconnect()
  }, [section])

  if (invalid) {
    return (
      <div className="flex min-h-screen items-center justify-center px-10 text-center">
        <p className="max-w-md text-lg leading-relaxed text-muted">
          Nothing to show yet — this block still needs the pieces marked below the preview before it
          can appear on the page.
        </p>
      </div>
    )
  }

  if (!section) return <div className="min-h-screen" />

  return (
    <div className="grain dotgrid relative min-h-screen">
      <div ref={bodyRef}>
        <SectionList sections={[section]} />
      </div>
    </div>
  )
}
