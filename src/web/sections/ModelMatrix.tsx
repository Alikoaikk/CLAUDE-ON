/**
 * The model line-up, side by side.
 *
 * A comparison only works if the eye can travel sideways, so every card is the
 * same card: the name where the name always is, the context figure on its own
 * ruled row at the same height in all three, the "best for" line pinned to the
 * bottom by `mt-auto` however long the strengths list above it runs. Uneven
 * cards would turn a comparison back into three adverts.
 *
 * The only colour is the corner mark and the tick beside each strength. Every
 * card sits on the same surface — painting the recommended one a different
 * colour makes it an ad, and makes the specs beside it harder to trust.
 *
 * The context figure is set in the mono face because it is data, which is the
 * one thing that face is reserved for here.
 */

import { Check } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import { BAND, TYPE } from './_tokens'
import { BandHeader, PillLink, Rise } from './_kit'

export default function ModelMatrix({
  eyebrow,
  heading,
  lead,
  models,
}: SectionContent['model_matrix']) {
  return (
    <div className={BAND.body}>
      <BandHeader eyebrow={eyebrow} heading={heading} lead={lead} />

      <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {models.map((model, i) => (
          <Rise key={`${model.name}-${i}`} index={i} className="h-full">
            <article className="card card-hover flex h-full flex-col rounded-3xl p-7">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className={TYPE.item}>{model.name}</h4>
                  {model.family && <p className={`${TYPE.figure} mt-1`}>{model.family}</p>}
                </div>
                {model.badge && (
                  <span className="shrink-0 rounded-full border border-coral/40 px-3 py-1 font-mono text-[10px] tracking-[0.2em] text-coral uppercase">
                    {model.badge}
                  </span>
                )}
              </div>

              {model.tagline && <p className={TYPE.itemBody}>{model.tagline}</p>}

              {model.context && (
                <p className="mt-5 flex items-baseline justify-between gap-3 border-t border-line pt-4">
                  <span className={TYPE.eyebrow}>reads at once</span>
                  <span className="font-mono text-sm text-ink tabular-nums">{model.context}</span>
                </p>
              )}

              {model.strengths.length > 0 && (
                <ul className="mt-5 space-y-2.5">
                  {model.strengths.map((strength, j) => (
                    <li key={j} className="flex gap-2.5 text-sm leading-relaxed text-muted">
                      <Check size={14} aria-hidden="true" className="mt-1.5 shrink-0 text-coral" />
                      <span className="min-w-0">{strength}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* pinned to the foot so the same line sits at the same height in
                  every card, whatever the list above it did */}
              <div className="mt-auto pt-6">
                {model.bestFor && (
                  <>
                    <p className={TYPE.eyebrow}>best for</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink">{model.bestFor}</p>
                  </>
                )}
                {model.href && (
                  <div className="mt-5">
                    <PillLink cta={{ label: `Explore ${model.name}`, href: model.href }} />
                  </div>
                )}
              </div>
            </article>
          </Rise>
        ))}
      </div>
    </div>
  )
}
