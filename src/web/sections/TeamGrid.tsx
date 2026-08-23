/**
 * The people.
 *
 * The move: each portrait is a circle sitting half outside the card it belongs
 * to, cut by the card's top edge. Faces boxed inside panels read as avatars —
 * a field of small identical thumbnails you scan past. Lifted onto the edge,
 * the circles line up on their own horizontal above the text and the row reads
 * as a masthead: the people first, their credits under them.
 *
 * Half of every circle therefore lives outside its card, so nothing in the
 * stack may clip: the overlap is bought with top padding on the cell, and the
 * portrait is a sibling of the card rather than a child of it.
 *
 * A missing photo becomes a monogram instead of a grey rectangle — a masthead
 * with a hole in it is worse than one drawn in letters.
 */

import type { SectionContent } from '@shared/content'
import { BAND, TYPE } from './_tokens'
import { BandHeader, Rise, SmartLink } from './_kit'

/** ring-1 in both states, so gaining coral on hover never shifts the layout */
const PORTRAIT =
  'h-full w-full rounded-full ring-1 ring-line transition duration-300 group-hover:ring-coral/40'

export default function TeamGrid({ heading, lead, people }: SectionContent['team_grid']) {
  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} lead={lead} />

      {/* gap-y is small because every cell already carries 3.5rem of its own
          head-room for the circle that hangs above it */}
      <div className="mt-12 grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {people.map((person, i) => {
          const card = (
            <>
              <h4 className={TYPE.item}>{person.name}</h4>
              {person.role && (
                <p className={`${TYPE.eyebrow} mt-2 text-coral`}>{person.role}</p>
              )}
              {person.bio && (
                <p className={`${TYPE.itemBody} mx-auto max-w-[36ch]`}>{person.bio}</p>
              )}
            </>
          )

          // pt-16 clears the 3.5rem of circle that comes down over the card
          const cls = `card flex h-full flex-col rounded-3xl px-6 pt-16 pb-7 text-center ${
            person.href ? 'card-hover' : ''
          }`

          return (
            <Rise key={`${person.name}-${i}`} index={i} className="h-full">
              <div className="group relative h-full pt-14">
                {person.href ? (
                  <SmartLink href={person.href} className={cls}>
                    {card}
                  </SmartLink>
                ) : (
                  <div className={cls}>{card}</div>
                )}

                {/* after the card in the DOM, so it paints over the edge it
                    overlaps; pointer-events off so the half covering the card
                    doesn't punch a hole in the link underneath */}
                <div className="pointer-events-none absolute top-0 left-1/2 h-28 w-28 -translate-x-1/2">
                  {person.photo.src ? (
                    <img
                      src={person.photo.src}
                      /* the name sits directly under it, so an editor leaving
                         alt empty is correct rather than careless */
                      alt={person.photo.alt}
                      loading="lazy"
                      className={`${PORTRAIT} object-cover`}
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`${PORTRAIT} flex items-center justify-center bg-elevated font-display text-3xl font-medium text-muted`}
                    >
                      {person.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
              </div>
            </Rise>
          )
        })}
      </div>
    </div>
  )
}
