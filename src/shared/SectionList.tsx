import { Fragment } from 'react'
import type { Section, SectionType } from './content'
import { SECTION_REGISTRY } from './registry'

/**
 * Renders validated sections in order.
 *
 * By the time a section reaches here `parseSection` has already dropped
 * anything unrenderable, so the unknown-type branch is belt-and-braces:
 * render nothing rather than take the page down.
 */
export default function SectionList({ sections }: { sections: Section[] }) {
  return (
    <>
      {sections.map((section, i) => {
        const entry = SECTION_REGISTRY[section.type as SectionType]
        if (!entry) return null

        // two adjacent sections of the same type read as one band
        const runsOn = entry.runsOn && sections[i - 1]?.type === section.type

        // The registry is keyed by the same union `section` is narrowed over, but
        // TS can't see that a *specific* entry pairs with this *specific* content
        // across the map lookup. The distributive `Section` union guarantees it.
        const Component = entry.Component as React.ComponentType<typeof section.content>

        return (
          <Fragment key={section.id}>
            <div className={runsOn ? '[&>*]:pt-0' : undefined}>
              <Component {...section.content} />
            </div>
          </Fragment>
        )
      })}
    </>
  )
}
