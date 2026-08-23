import type { SectionContent } from '@shared/content'
import Blocks from '../../components/NotionBlocks'
import { BAND } from './_tokens'

/**
 * A block of imported rich content. Sealed: editors reorder, hide and retitle
 * it, but the block tree itself came from an import and is not hand-edited in
 * a form — there is no rich-text builder (design.md §1).
 */
export default function RichText({ heading, blocks }: SectionContent['rich_text']) {
  return (
    <div className={BAND.body}>
      {heading && (
        <h3 className="mb-8 font-display text-3xl font-medium text-ink">{heading}</h3>
      )}
      <Blocks blocks={blocks} />
    </div>
  )
}
