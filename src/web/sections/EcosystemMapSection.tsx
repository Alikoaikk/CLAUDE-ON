import type { SectionContent } from '@shared/content'
import EcosystemMap from '../../components/EcosystemMap'
import { BAND, TYPE } from './_tokens'
import { Rise } from './_kit'

/**
 * Sealed. The map's nodes, edges and scroll choreography are fixed geometry —
 * an editor changes the words around it, never the graph. (design.md §7)
 *
 * The words all live here, on the CMS row: the diagram below takes them as
 * props rather than reading a data module, so what the editor types is what
 * the page shows.
 */
export default function EcosystemMapSection({
  heading,
  quote,
  ascii,
}: SectionContent['ecosystem_map']) {
  return (
    <div className={BAND.body}>
      {heading && (
        <Rise>
          <h3 className={TYPE.band}>{heading}</h3>
        </Rise>
      )}
      {quote && (
        <Rise>
          <blockquote
            className={`border-l-2 border-coral pl-5 text-lg text-muted italic ${
              heading ? 'mt-4' : ''
            }`}
          >
            {quote}
          </blockquote>
        </Rise>
      )}
      <EcosystemMap ascii={ascii} />
    </div>
  )
}
