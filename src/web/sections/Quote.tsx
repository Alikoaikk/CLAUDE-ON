import type { SectionContent } from '@shared/content'
import { BAND } from './_tokens'
import { Rise } from './_kit'

/**
 * A pull quote, set as a standalone statement.
 *
 * The one move: the opening quotation mark is set enormous in Fraunces and
 * hollowed out with `.outline-text` — the same treatment as the footer's
 * drifting wordmark. Reusing a mark the site already owns is what keeps this
 * from reading as a stock testimonial block, and because the stroke is a
 * hairline it frames the words instead of competing with them.
 *
 * Everything but `quote` is optional — including the portrait — so the
 * attribution row disappears whole rather than leaving a stub behind.
 */
export default function Quote({ quote, attribution, role, portrait }: SectionContent['quote']) {
  const hasCredit = Boolean(attribution || role || portrait.src)

  return (
    <div className={BAND.open}>
      <Rise className="relative mx-auto max-w-4xl text-center">
        {/* the hollow mark: decorative, and never selectable or clickable */}
        <span
          aria-hidden
          className="outline-text pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 select-none font-display text-[7rem] leading-none font-semibold md:-top-16 md:text-[12rem]"
        >
          &ldquo;
        </span>

        <blockquote className="relative">
          <p className="text-balance font-display text-2xl leading-snug font-medium text-ink md:text-4xl">
            {quote}
          </p>

          {hasCredit && (
            <footer className="mt-8 flex items-center justify-center gap-3">
              {portrait.src && (
                <img
                  src={portrait.src}
                  alt={portrait.alt || attribution}
                  loading="lazy"
                  className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-line"
                />
              )}
              <div className={portrait.src ? 'text-left' : 'text-center'}>
                {attribution && (
                  <cite className="block text-sm font-semibold not-italic text-ink">
                    {attribution}
                  </cite>
                )}
                {role && <span className="block text-sm text-faint">{role}</span>}
              </div>
            </footer>
          )}
        </blockquote>
      </Rise>
    </div>
  )
}
