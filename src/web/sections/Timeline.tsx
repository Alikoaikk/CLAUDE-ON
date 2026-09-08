/**
 * A dated sequence — the one band where order is not a layout choice but the
 * information itself.
 *
 * The move: a single hairline rule runs down the list with a small coral node
 * on it at every entry, and it is drawn segment by segment so that it **stops
 * dead at the last node**. A rail that trails off past the final entry is
 * making a claim the content doesn't support — that there is more after this.
 * Here the line ends where the history ends.
 *
 * The entries are never numbered. A timeline that prints `01 / 02 / 03` beside
 * real dates is carrying two orderings, one of them invented; the date is the
 * marker, so it gets the mono face the site reserves for data and the coral the
 * site reserves for the thing you are meant to read first.
 */

import type { SectionContent } from '@shared/content'
import { BAND, TYPE } from './_tokens'
import { BandHeader, Rise } from './_kit'
import InlineMd from '../../components/ui/InlineMd'

export default function Timeline({ heading, lead, entries }: SectionContent['timeline']) {
  const last = entries.length - 1

  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} lead={lead} />

      {/* `pl-1` reserves the four pixels the node's halo hangs into */}
      <ol className="mt-10 pl-1">
        {entries.map((entry, i) => (
          <li key={`${entry.title}-${i}`} className="relative pb-10 pl-7 last:pb-0 sm:pl-10">
            {/* One segment per entry, from this node down to the next one — and
                none at all on the last, which is what makes the rail terminate.
                The negative bottom carries it across the gap between items so
                the segments meet as one continuous rule. */}
            {i < last && (
              <span
                aria-hidden="true"
                className="absolute top-[0.6rem] bottom-[-0.6rem] left-[4px] w-px bg-line"
              />
            )}
            <span
              aria-hidden="true"
              className="absolute top-[0.6rem] left-0 h-[9px] w-[9px] -translate-y-1/2 rounded-full bg-coral ring-4 ring-coral/10"
            />

            {/* the rail stays put; only the words arrive */}
            <Rise index={i}>
              <div className="md:grid md:grid-cols-[9rem_1fr] md:gap-8">
                {entry.date && <p className={`${TYPE.figure} text-coral`}>{entry.date}</p>}
                <div className="min-w-0">
                  {entry.title && (
                    <h4 className={`${TYPE.item} ${entry.date ? 'mt-1 md:mt-0' : ''}`}>
                      {entry.title}
                    </h4>
                  )}
                  {entry.body && (
                    <p className={`${TYPE.itemBody} max-w-prose`}>
                      <InlineMd text={entry.body} />
                    </p>
                  )}
                </div>
              </div>
            </Rise>
          </li>
        ))}
      </ol>
    </div>
  )
}
