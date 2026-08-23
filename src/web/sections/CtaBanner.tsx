import type { SectionContent } from '@shared/content'
import { BAND, TYPE, useMotionOn } from './_tokens'
import { Rise, PillLink } from './_kit'

/**
 * The closing ask.
 *
 * The one move: this is the single place the site spends its coral at full
 * strength. Everywhere else coral is a hairline or a small accent, so a warm
 * wash here — two blurred `.glow-blob`s behind an elevated panel — reads as
 * "this is the end of the page" without a word being said about it.
 *
 * The wash is built from `bg-coral` / `bg-peach` at low opacity rather than a
 * fixed gradient, so the cream theme gets a soft warm bloom instead of the mud
 * a dark-tuned gradient would leave on it.
 */
export default function CtaBanner({
  eyebrow,
  heading,
  body,
  primary,
  secondary,
}: SectionContent['cta_banner']) {
  const on = useMotionOn()
  const float = on ? 'animate-float-slow' : ''

  return (
    <div className={BAND.open}>
      <Rise>
        <div className="relative overflow-hidden rounded-3xl border border-coral/25 bg-elevated px-6 py-14 text-center md:px-16 md:py-20">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div
              className={`glow-blob -top-32 left-1/2 h-72 w-[34rem] max-w-[130%] -translate-x-1/2 bg-coral/30 ${float}`}
            />
            <div className={`glow-blob -right-20 -bottom-28 h-64 w-80 bg-peach/25 ${float}`} />
          </div>

          <div className="relative mx-auto max-w-3xl">
            {eyebrow && <p className={`${TYPE.eyebrow} text-coral`}>{eyebrow}</p>}

            {heading && (
              <h3
                className={`text-balance font-display text-3xl leading-tight font-medium text-ink md:text-5xl ${
                  eyebrow ? 'mt-4' : ''
                }`}
              >
                {heading}
              </h3>
            )}

            {body && (
              <p className="mx-auto mt-4 max-w-2xl leading-relaxed text-muted">{body}</p>
            )}

            {(primary || secondary) && (
              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                {primary && <PillLink cta={primary} tone="loud" />}
                {secondary && <PillLink cta={secondary} tone="quiet" />}
              </div>
            )}
          </div>
        </div>
      </Rise>
    </div>
  )
}
