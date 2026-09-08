import type { SectionContent } from '@shared/content'
import { BAND, TYPE } from './_tokens'
import { PillLink, Rise } from './_kit'
import InlineMd from '../../components/ui/InlineMd'

/**
 * A single aside: a mark, a title, a body and one optional thing to click.
 *
 * Everything aligns to the TOP of the panel rather than its middle. A callout
 * holding one sentence looks the same either way, but this section's body is a
 * free-text field — the moment an editor pastes fifteen lines into it, centring
 * strands the icon and the button halfway down an otherwise empty column.
 */
export default function Callout({ icon, title, body, cta }: SectionContent['callout']) {
  return (
    <div className={BAND.body}>
      <Rise>
        <div className="glass flex flex-col gap-5 rounded-3xl border-l-2 border-l-coral p-7 md:flex-row md:items-start">
          {/* nudged down to sit on the title's cap height, not its line box */}
          {icon && <span className="text-3xl leading-none md:mt-1">{icon}</span>}

          <div className="min-w-0 flex-1">
            {title && <h3 className={TYPE.panel}>{title}</h3>}
            {body && (
              <p className={`mt-2 whitespace-pre-line ${TYPE.body}`}>
                <InlineMd text={body} />
              </p>
            )}
          </div>

          {cta && <PillLink cta={cta} />}
        </div>
      </Rise>
    </div>
  )
}
