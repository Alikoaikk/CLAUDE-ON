/**
 * Numbered steps that carry commands.
 *
 * `Steps` is the same shape for prose; this one exists because a step whose
 * point is a line you must copy needs the terminal block, and often more than
 * one of them — the same step spelled for two operating systems. So the
 * commands are a list inside the step, each with its own small label, and the
 * labels are what let a reader skip straight to their own machine.
 *
 * The column is held narrower than the band. These are instructions to follow
 * with a terminal open beside them, and a command stretched across a wide
 * screen is harder to read back than a short one.
 */

import type { SectionContent } from '@shared/content'
import CodeBlock from '../../components/ui/CodeBlock'
import { BAND, TYPE } from './_tokens'
import { BandHeader, Rise } from './_kit'
import InlineMd from '../../components/ui/InlineMd'

export default function InstallSteps({ heading, lead, steps }: SectionContent['install_steps']) {
  return (
    <div className={BAND.body}>
      <BandHeader heading={heading} lead={lead} />

      <ol className="mt-10 max-w-3xl space-y-12">
        {steps.map((step, i) => (
          <li key={`${step.title}-${i}`}>
            <Rise index={i}>
              <div className="flex items-baseline gap-3">
                <span
                  aria-hidden="true"
                  className="font-mono text-sm font-medium text-coral tabular-nums"
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h4 className={TYPE.item}>{step.title}</h4>
              </div>

              {/* indented to the title, so the number column stays a column */}
              <div className="sm:ml-9">
                {step.body && (
                  <p className="mt-2 leading-relaxed text-muted">
                    <InlineMd text={step.body} />
                  </p>
                )}

                {step.blocks.map((block, bi) => (
                  <div key={bi} className="mt-4">
                    {block.label && (
                      <p className={`${TYPE.eyebrow} mb-2`}>{block.label}</p>
                    )}
                    <CodeBlock lang={block.lang} code={block.code} />
                  </div>
                ))}

                {step.note && (
                  <p className="mt-4 text-sm leading-relaxed text-faint">
                    <InlineMd text={step.note} />
                  </p>
                )}
              </div>
            </Rise>
          </li>
        ))}
      </ol>
    </div>
  )
}
