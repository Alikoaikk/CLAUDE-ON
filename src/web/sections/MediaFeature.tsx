/**
 * A picture beside words — the layout primitive the rest of the site is built
 * out of everywhere except here.
 *
 * The move: the picture's panel is dropped below the text column's cap line
 * instead of sharing it. Two things flush to the same baseline read as a
 * sequence — caption under figure, step one then step two. Offset, they read as
 * peers: neither one is the other's explanation. The coral hairline under the
 * eyebrow runs *across* the text column toward the picture, tying the pair back
 * together after the offset has pulled them apart.
 *
 * On a phone there is only one column, and the picture always takes it first:
 * reading a caption before the thing it captions is wrong at every width.
 */

import type { SectionContent } from '@shared/content'
import { BAND, TYPE } from './_tokens'
import { Rise, PillLink } from './_kit'

export default function MediaFeature({
  eyebrow,
  heading,
  body,
  image,
  mediaSide,
  bullets,
  cta,
}: SectionContent['media_feature']) {
  const hasImage = Boolean(image?.src)
  const mediaLeft = mediaSide === 'left'
  const points = bullets.filter((b) => b.trim() !== '')

  return (
    <div className={BAND.open}>
      <div
        className={`grid items-start gap-10 ${
          hasImage ? 'md:grid-cols-2 md:items-center md:gap-14 lg:gap-20' : ''
        }`}
      >
        {/* picture first on a phone, whichever side it takes on a wide screen */}
        {hasImage && (
          <Rise index={1} className={`order-1 ${mediaLeft ? 'md:order-1' : 'md:order-2'}`}>
            <figure className="overflow-hidden rounded-3xl border border-line bg-tint-1 p-2">
              {/* height stays natural: an editor's picture is whatever shape it is,
                  and a forced aspect would crop a screenshot into nonsense */}
              <img
                src={image.src}
                alt={image.alt}
                loading="lazy"
                className="w-full rounded-[1.15rem]"
              />
            </figure>
          </Rise>
        )}

        <div className={`order-2 min-w-0 ${mediaLeft ? 'md:order-2' : 'md:order-1'}`}>
          <Rise>
            {eyebrow && (
              <>
                <p className={`${TYPE.eyebrow} text-coral`}>{eyebrow}</p>
                {/* the rule that runs out from under the eyebrow */}
                <div className="mt-4 flex items-center" aria-hidden="true">
                  <span className="h-px w-16 bg-coral" />
                  <span className="h-px flex-1 bg-line" />
                </div>
              </>
            )}
            {heading && <h3 className={`${TYPE.band} ${eyebrow ? 'mt-6' : ''}`}>{heading}</h3>}
            {body && (
              <p className={`${TYPE.body} mt-4 max-w-prose whitespace-pre-line`}>{body}</p>
            )}
          </Rise>

          {points.length > 0 && (
            <Rise index={1}>
              {/* supporting points, never numbered — they are not a sequence */}
              <ul className="mt-7 space-y-3">
                {points.map((point, i) => (
                  <li key={`${point}-${i}`} className="flex items-start gap-3 text-muted">
                    <span
                      className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-coral/70"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </Rise>
          )}

          {cta && (
            <Rise index={2}>
              <div className="mt-8">
                <PillLink cta={cta} />
              </div>
            </Rise>
          )}
        </div>
      </div>
    </div>
  )
}
