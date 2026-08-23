/**
 * A self-hosted clip — a real file in a panel, never a third-party iframe.
 *
 * The move is the `ambient` switch made visible. An ambient clip has no
 * controls, so the reader is owed an answer to "is this broken, is there
 * something to press": the mono stamp on the panel says it loops on purpose.
 * A film keeps its controls, its poster and `preload="metadata"`, and gets no
 * stamp, because nothing about it needs explaining.
 *
 * Reduced motion demotes an ambient clip to a film rather than hiding it: video
 * that starts moving on its own is exactly what that setting is asking us not
 * to do, but the content is still the content, so it gets controls instead.
 */

import type { SectionContent } from '@shared/content'
import { BAND, TYPE, useMotionOn } from './_tokens'
import { BandHeader, Rise } from './_kit'

export default function VideoEmbed({
  heading,
  lead,
  src,
  poster,
  caption,
  ambient,
}: SectionContent['video_embed']) {
  const motionOn = useMotionOn()
  /** an ambient clip only actually plays itself when motion is welcome */
  const loops = ambient && motionOn
  const label = poster?.alt || caption

  return (
    <div className={BAND.open}>
      <BandHeader heading={heading} lead={lead} />

      {src && (
        <Rise index={1}>
          <figure className={heading || lead ? 'mt-8' : ''}>
            <div className="relative overflow-hidden rounded-3xl border border-line bg-tint-1 p-2">
              {loops ? (
                <video
                  key="ambient"
                  src={src}
                  poster={poster?.src || undefined}
                  aria-label={label || undefined}
                  autoPlay
                  muted
                  loop
                  playsInline
                  className="w-full rounded-[1.15rem] bg-bg"
                />
              ) : (
                <video
                  key="film"
                  src={src}
                  poster={poster?.src || undefined}
                  aria-label={label || undefined}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full rounded-[1.15rem] bg-bg"
                />
              )}

              {loops && (
                <span
                  className={`glass pointer-events-none absolute top-5 left-5 rounded-full px-3 py-1 ${TYPE.figure}`}
                >
                  loop
                </span>
              )}
            </div>

            {caption && <figcaption className={`${TYPE.figure} mt-4`}>{caption}</figcaption>}
          </figure>
        </Rise>
      )}
    </div>
  )
}
