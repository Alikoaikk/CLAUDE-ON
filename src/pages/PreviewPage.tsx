/**
 * The page inside every preview frame.
 *
 * It renders one section with its **real component**, through `parseSection` —
 * so a block that wouldn't appear on the page doesn't appear in its preview
 * either. Content arrives by `postMessage` from the editor and redraws as the
 * editor types.
 */

import { useEffect, useState } from 'react'
import type { Section, SectionType } from '@shared/content'
import { parseContent } from '@cms/content'
import SectionList from '@shared/SectionList'

interface Message {
  source: 'cms-preview'
  type: SectionType
  content: unknown
}

export default function PreviewPage() {
  const [section, setSection] = useState<Section | null>(null)
  const [invalid, setInvalid] = useState(false)

  useEffect(() => {
    function onMessage(event: MessageEvent) {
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
        content,
      } as Section)
    }

    window.addEventListener('message', onMessage)
    // tell the editor the frame is listening
    window.parent?.postMessage({ source: 'cms-preview-ready' }, '*')
    return () => window.removeEventListener('message', onMessage)
  }, [])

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
      <SectionList sections={[section]} />
    </div>
  )
}
