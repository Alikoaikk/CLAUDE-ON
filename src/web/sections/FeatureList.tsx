/**
 * A spec list: a mark, a label, a note. Deliberately *not* `CardGrid`.
 *
 * `CardGrid` is a set of destinations — every tile is a rounded panel with a
 * shadow and an arrow, because pressing it takes you somewhere. Nothing here
 * goes anywhere. So the panels, the lift and the arrow all come off, and what
 * is left is ruled: hairlines run between the rows *and* between the columns,
 * which turns three columns of properties into the table of properties it
 * actually is. Square corners, on a page of 2rem radii, say the same thing.
 *
 * The rules are drawn once each. Every cell carries only its top and left
 * hairline and the grid is nudged a pixel up and left inside a clipping
 * container, so the outer edges are cut away and the band's own top and bottom
 * rules are never doubled — at any column count, at any width, with no
 * per-index border arithmetic that a reflow could get wrong.
 */

import type { SectionContent } from '@shared/content'
import { BAND, TYPE } from './_tokens'
import { BandHeader, Rise } from './_kit'
import InlineMd from '../../components/ui/InlineMd'

/** `columns` is validated to 1–3. Written out, never interpolated: Tailwind
 *  only sees class names that appear in the source. */
const COLS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
}

export default function FeatureList({
  heading,
  lead,
  columns,
  items,
}: SectionContent['feature_list']) {
  // One item with a mark gives every row a mark column, so the labels line up
  // in a single edge instead of stepping in and out by row.
  const marked = items.some((item) => item.icon)

  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} lead={lead} />

      <div className="mt-10 overflow-hidden border-y border-line">
        <div className={`-mt-px -ml-px grid ${COLS[columns] ?? COLS[3]}`}>
          {items.map((item, i) => (
            <div
              key={`${item.title}-${i}`}
              className="border-t border-l border-line transition-colors hover:bg-tint-1"
            >
              <Rise index={i} className="flex h-full items-start gap-4 px-5 py-7 sm:px-6">
                {marked && (
                  <span aria-hidden="true" className="w-6 shrink-0 text-xl leading-7">
                    {item.icon}
                  </span>
                )}
                <div className="min-w-0">
                  {item.title && (
                    <h4 className="font-display text-lg leading-7 font-medium text-ink">
                      {item.title}
                    </h4>
                  )}
                  {item.body && (
                    <p className={TYPE.itemBody}>
                      <InlineMd text={item.body} />
                    </p>
                  )}
                </div>
              </Rise>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
