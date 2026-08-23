import { Check } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import { BAND, TYPE } from './_tokens'
import { Rise, BandHeader, PillLink } from './_kit'

/**
 * The plans, side by side.
 *
 * The one move: the featured plan is marked with a coral hairline and a small
 * coral label — not a different background. A plan painted another colour reads
 * as an ad; a hairline reads as an editor's recommendation, and it keeps all
 * three cards on the same surface so the prices stay comparable.
 *
 * The hairline is drawn as an overlay element rather than a `ring-*`/`border-*`
 * utility on the card itself: `.card` sets `border` and `box-shadow` from
 * unlayered CSS, which outranks any Tailwind utility layered on top of it.
 */
export default function PricingTable({
  heading,
  lead,
  note,
  plans,
}: SectionContent['pricing_table']) {
  const anyFeatured = plans.some((plan) => plan.featured)
  const hasHeader = Boolean(heading || lead)

  /* a two-plan table centred at two columns beats two columns plus a hole */
  const cols =
    plans.length === 1
      ? 'max-w-md'
      : plans.length === 2
        ? 'sm:grid-cols-2 max-w-4xl'
        : 'sm:grid-cols-2 lg:grid-cols-3'

  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} lead={lead} align="center" />

      <div className={`mx-auto grid grid-cols-1 gap-5 ${cols} ${hasHeader ? 'mt-10' : ''}`}>
        {plans.map((plan, i) => (
          <Rise key={`${plan.name}-${i}`} index={i} className="h-full">
            <div className="card card-hover relative flex h-full flex-col rounded-3xl p-7">
              {plan.featured && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-3xl border border-coral/50"
                />
              )}

              {anyFeatured && (
                <p className="h-5 font-mono text-[10px] leading-5 tracking-[0.25em] text-coral uppercase">
                  {plan.featured ? 'Recommended' : ''}
                </p>
              )}

              <h4 className={TYPE.item}>{plan.name}</h4>

              {(plan.price || plan.cadence) && (
                <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                  {plan.price && (
                    <span className="font-display text-4xl font-semibold text-ink tabular-nums">
                      {plan.price}
                    </span>
                  )}
                  {plan.cadence && <span className="text-sm text-faint">{plan.cadence}</span>}
                </p>
              )}

              {plan.body && <p className={TYPE.itemBody}>{plan.body}</p>}

              {plan.features.length > 0 && (
                <ul className="mt-6 space-y-2.5 border-t border-line pt-6">
                  {plan.features.map((feature, j) => (
                    <li key={j} className="flex gap-2.5 text-sm leading-relaxed text-muted">
                      <Check size={14} className="mt-1.5 shrink-0 text-coral" />
                      <span className="min-w-0">{feature}</span>
                    </li>
                  ))}
                </ul>
              )}

              {plan.cta && (
                <div className="mt-auto pt-7">
                  <PillLink cta={plan.cta} tone={plan.featured ? 'loud' : 'quiet'} />
                </div>
              )}
            </div>
          </Rise>
        ))}
      </div>

      {note && (
        <Rise index={plans.length}>
          <p className="mt-8 text-center text-sm text-faint">{note}</p>
        </Rise>
      )}
    </div>
  )
}
