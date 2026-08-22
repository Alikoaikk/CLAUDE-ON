import { Fragment } from 'react'
import type { Section, SectionType } from './content'
import { SECTION_REGISTRY } from './registry'
import { RevealContext } from './reveal'

/**
 * Renders validated sections in order.
 *
 * By the time a section reaches here `parseSection` has already dropped
 * anything unrenderable, so the unknown-type branch is belt-and-braces:
 * render nothing rather than take the page down.
 *
 * Row properties are applied here, once, for every type: `background` becomes
 * a token-built surface class on the wrapper, and `reveal` (page switch AND
 * row switch — absence means on) feeds the context every motion wrapper reads.
 */
export default function SectionList({
  sections,
  reveal = true,
}: {
  sections: Section[]
  /** the page-level switch; a row can still turn itself off */
  reveal?: boolean
}) {
  return (
    <>
      {sections.map((section, i) => {
        const entry = SECTION_REGISTRY[section.type as SectionType]
        if (!entry) return null

        // two adjacent sections of the same type read as one band
        const runsOn = entry.runsOn && sections[i - 1]?.type === section.type
        const surface = section.background ? `surface-band surface-${section.background}` : ''

        // The registry is keyed by the same union `section` is narrowed over, but
        // TS can't see that a *specific* entry pairs with this *specific* content
        // across the map lookup. The distributive `Section` union guarantees it.
        const Component = entry.Component as React.ComponentType<typeof section.content>

        return (
          <Fragment key={section.id}>
            <RevealContext.Provider value={reveal && section.reveal !== false}>
              <div className={`${runsOn ? '[&>*]:pt-0' : ''} ${surface}`.trim() || undefined}>
                <Component {...section.content} />
              </div>
            </RevealContext.Provider>
          </Fragment>
        )
      })}
    </>
  )
}
