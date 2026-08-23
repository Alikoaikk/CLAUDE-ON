/**
 * A grid of pictures, any one of which opens full-screen.
 *
 * The move: on hover the *picture* moves and its frame does not. Every tile is
 * a fixed window onto an image that is slightly larger than the window, so
 * pointing at one pushes it in rather than lifting it out. A gallery whose
 * tiles rise off the page turns a wall of images into a wall of buttons; here
 * the grid stays dead still and only the view through it shifts, which is also
 * the truthful hint — there is more of this image than you can currently see.
 *
 * Mixed source sizes are absorbed by a fixed aspect box plus `object-cover`, so
 * one tall portrait can't ladder the whole grid.
 */

import { useEffect, useState } from 'react'
import { Expand } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import Lightbox from '../../components/ui/Lightbox'
import { BAND } from './_tokens'
import { BandHeader, Rise } from './_kit'

/** `columns` is validated to 2–4; a phone never gets more than two. */
const COLS: Record<number, string> = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
}

export default function Gallery({ heading, lead, columns, images }: SectionContent['gallery']) {
  const [open, setOpen] = useState<number | null>(null)
  const shots = images.filter((img) => img.src)

  // Lightbox itself closes on backdrop click and on its own button, but not on
  // a keypress — so the escape hatch is wired here.
  useEffect(() => {
    if (open === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const current = open !== null ? shots[open] : null

  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} lead={lead} />

      {shots.length > 0 && (
        <div className={`mt-8 grid gap-4 sm:gap-5 ${COLS[columns] ?? COLS[3]}`}>
          {shots.map((img, i) => (
            <Rise key={`${img.src}-${i}`} index={i}>
              <button
                type="button"
                onClick={() => setOpen(i)}
                aria-label={img.alt ? `Open image: ${img.alt}` : 'Open image'}
                className="group relative block aspect-[4/3] w-full overflow-hidden rounded-3xl border border-line bg-tint-1 transition-colors hover:border-coral/40"
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                />
                {/* the affordance: this tile goes somewhere when you press it */}
                <span className="glass pointer-events-none absolute right-3 bottom-3 rounded-full p-2 text-ink opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                  <Expand size={14} />
                </span>
              </button>
            </Rise>
          ))}
        </div>
      )}

      <Lightbox
        src={current?.src ?? null}
        alt={current?.alt ?? ''}
        onClose={() => setOpen(null)}
      />
    </div>
  )
}
