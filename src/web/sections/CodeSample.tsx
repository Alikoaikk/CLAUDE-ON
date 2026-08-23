import type { SectionContent } from '@shared/content'
import CodeBlock from '../../components/ui/CodeBlock'
import { BAND } from './_tokens'
import { Rise, BandHeader } from './_kit'

/**
 * A framed code panel. The panel itself is `CodeBlock` — dark ground, traffic
 * lights, copy button — and it is already the loudest object on any page it
 * lands on, so everything this band adds is deliberately quiet: a mono caption
 * carrying the filename in its own case (a filename is not a label to be
 * uppercased) and a hairline running out to the margin.
 *
 * The measure is capped at `max-w-4xl` rather than the band's full width: a
 * 1280px line of monospace is a line nobody reads to the end of.
 */
export default function CodeSample({
  heading,
  lead,
  filename,
  lang,
  code,
}: SectionContent['code_sample']) {
  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} lead={lead} />

      <Rise className={`max-w-4xl ${heading || lead ? 'mt-8' : ''}`}>
        {filename && (
          <div className="mb-3 flex items-center gap-3">
            <span className="font-mono text-xs text-faint">{filename}</span>
            <span className="h-px flex-1 bg-line" aria-hidden />
          </div>
        )}
        <CodeBlock code={code} lang={lang || undefined} />
      </Rise>
    </div>
  )
}
