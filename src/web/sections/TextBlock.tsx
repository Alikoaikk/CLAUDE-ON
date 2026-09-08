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
 *
 * A paragraph whose every line starts with `- ` is a bulleted list, and one
 * whose every line starts with `1. ` is a numbered one — the two shapes a
 * lesson keeps needing that a run of sentences cannot give it. A list is never
 * the lede; the lede is the sentence that introduces it.
 */

const BULLET = /^\s*[-*•]\s+/
const NUMBER = /^\s*\d+[.)]\s+/

type Block =
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; items: string[] }

function parse(body: string): Block[] {
  return body
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk) => {
      const lines = chunk.split('\n').map((l) => l.trim()).filter(Boolean)
      if (lines.length > 0 && lines.every((l) => BULLET.test(l))) {
        return { kind: 'list', ordered: false, items: lines.map((l) => l.replace(BULLET, '')) }
      }
      if (lines.length > 0 && lines.every((l) => NUMBER.test(l))) {
        return { kind: 'list', ordered: true, items: lines.map((l) => l.replace(NUMBER, '')) }
      }
      return { kind: 'paragraph', text: chunk }
    })
}

export default function TextBlock({ heading, body, align }: SectionContent['text_block']) {
  const blocks = parse(body)

  const centered = align === 'center'
  /** a lede only means something when something follows it, and only a sentence can lead */
  const lede = blocks.length > 1 && blocks[0].kind === 'paragraph'

  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} align={align} />

      {blocks.length > 0 && (
        <div
          className={`max-w-prose space-y-5 ${heading ? 'mt-6' : ''} ${
            centered ? 'mx-auto text-center' : ''
          }`}
        >
          {blocks.map((block, i) => (
            <Rise key={i} index={i} y={14} step={0.05} duration={0.55}>
              {block.kind === 'paragraph' ? (
                <p
                  className={
                    lede && i === 0
                      ? 'text-lg leading-relaxed text-ink/90 md:text-xl'
                      : TYPE.body
                  }
                >
                  <InlineMd text={block.text} />
                </p>
              ) : block.ordered ? (
                <ol
                  className={`list-decimal space-y-2 pl-6 marker:font-mono marker:text-sm marker:text-coral ${TYPE.body} ${
                    centered ? 'inline-block text-left' : ''
                  }`}
                >
                  {block.items.map((item, j) => (
                    <li key={j} className="pl-1">
                      <InlineMd text={item} />
                    </li>
                  ))}
                </ol>
              ) : (
                <ul
                  className={`list-disc space-y-2 pl-6 marker:text-coral ${TYPE.body} ${
                    centered ? 'inline-block text-left' : ''
                  }`}
                >
                  {block.items.map((item, j) => (
                    <li key={j} className="pl-1">
                      <InlineMd text={item} />
                    </li>
                  ))}
                </ul>
              )}
            </Rise>
          ))}
        </div>
      )}
    </div>
  )
}
