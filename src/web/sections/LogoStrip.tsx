import type { SectionContent } from '@shared/content'
import { BAND, TYPE, useMotionOn } from './_tokens'
import { Rise, SmartLink } from './_kit'

type Logo = SectionContent['logo_strip']['logos'][number]

/**
 * A row of supporting marks: who else is in the picture.
 *
 * The one move: `drift` reuses `.animate-marquee`, the footer's own motion, so
 * the site has exactly one sideways drift rather than two that nearly match.
 * The mechanism is the footer's too — the track is duplicated and the keyframe
 * travels -50%, which only reads as endless because the halves are identical.
 *
 * Logos sit at reduced opacity and come up on hover: they are evidence for the
 * claim above them, never the subject of the band. A logo with no picture is
 * set as a wordmark — the designed fallback, not a broken image.
 */
export default function LogoStrip({ heading, logos, drift }: SectionContent['logo_strip']) {
  const on = useMotionOn()
  /* the CMS reveal switch does not reach a CSS animation, so gate it here */
  const drifting = drift && on

  return (
    <div className={BAND.open}>
      {heading && (
        <Rise>
          <p className={`${TYPE.eyebrow} text-center`}>{heading}</p>
        </Rise>
      )}

      <Rise index={1} className={heading ? 'mt-10' : undefined}>
        {drifting ? (
          <div className="group relative overflow-hidden">
            <div className="animate-marquee flex w-max group-hover:[animation-play-state:paused]">
              {/* four identical groups: -50% lands on a seam, and a short list
                  still fills a wide viewport */}
              {Array.from({ length: 4 }).map((_, group) => (
                <div key={group} className="flex shrink-0 items-center gap-12 px-6">
                  {logos.map((logo, i) => (
                    /* only the first pass is real: the copies are scenery, and
                       linking them would put the same target in the tab order
                       four times */
                    <Mark key={`${group}-${i}`} logo={logo} decorative={group > 0} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-x-12 gap-y-8">
            {logos.map((logo, i) => (
              <Mark key={i} logo={logo} />
            ))}
          </div>
        )}
      </Rise>
    </div>
  )
}

/** One mark: a picture when there is one, otherwise the label set as a wordmark. */
function Mark({ logo, decorative = false }: { logo: Logo; decorative?: boolean }) {
  const inner = logo.src ? (
    <img
      src={logo.src}
      alt={decorative ? '' : logo.label}
      loading="lazy"
      className="h-8 w-auto max-w-[10rem] object-contain"
    />
  ) : (
    <span className="font-display text-xl font-medium whitespace-nowrap text-ink">
      {logo.label}
    </span>
  )

  const cls =
    'flex min-h-8 shrink-0 items-center opacity-50 transition-opacity duration-300 hover:opacity-100'

  if (decorative) {
    return (
      <div className={cls} aria-hidden>
        {inner}
      </div>
    )
  }

  return logo.href ? (
    <SmartLink href={logo.href} className={cls}>
      {inner}
    </SmartLink>
  ) : (
    <div className={cls}>{inner}</div>
  )
}
