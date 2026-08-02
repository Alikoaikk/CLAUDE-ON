import type { SectionContent } from '@shared/content'
import EcosystemMap from '../../components/EcosystemMap'

/**
 * Sealed. The map's nodes, edges and scroll choreography are fixed geometry —
 * an editor changes the words around it, never the graph. (design.md §7)
 */
export default function EcosystemMapSection({ heading, quote }: SectionContent['ecosystem_map']) {
  return (
    <div>
      {(heading || quote) && (
        <div className="mx-auto mb-4 w-full max-w-7xl px-6">
          {heading && <h3 className="font-display text-2xl font-medium text-ink">{heading}</h3>}
          {quote && <p className="mt-2 text-muted">{quote}</p>}
        </div>
      )}
      <EcosystemMap />
    </div>
  )
}
