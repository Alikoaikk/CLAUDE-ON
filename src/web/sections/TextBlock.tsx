import type { SectionContent } from '@shared/content'
import InlineMd from '../../components/ui/InlineMd'
import { BAND, TYPE } from './_tokens'
import { Rise, BandHeader } from './_kit'

/**
 * Plain prose — the one thing the site could not do until now, since its only
 * other words-on-a-page block is the sealed Notion import.
 *
 * Blank lines are the paragraph break, which is the convention anyone typing
 * into a textarea already has in their fingers. When there is more than one
 * paragraph the first is set as a lede: a step larger and at full ink against
 * the muted body beneath it, so a written block arrives with a shape instead of
 * as an undifferentiated grey slab. A single paragraph gets no lede — there is
 * nothing for it to lead.
 */
export default function TextBlock({ heading, body, align }: SectionContent['text_block']) {
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)

  const centered = align === 'center'
  /** a lede only means something when something follows it */
  const lede = paragraphs.length > 1

  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} align={align} />

      {paragraphs.length > 0 && (
        <div
          className={`max-w-prose space-y-5 ${heading ? 'mt-6' : ''} ${
            centered ? 'mx-auto text-center' : ''
          }`}
        >
          {paragraphs.map((paragraph, i) => (
            <Rise key={i} index={i} y={14} step={0.05} duration={0.55}>
              <p
                className={
                  lede && i === 0
                    ? 'text-lg leading-relaxed text-ink/90 md:text-xl'
                    : TYPE.body
                }
              >
                <InlineMd text={paragraph} />
              </p>
            </Rise>
          ))}
        </div>
      )}
    </div>
  )
}
