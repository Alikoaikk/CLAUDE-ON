import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import Reveal from '../../components/ui/Reveal'
import { BAND } from './_tokens'

export default function Callout({ icon, title, body, cta }: SectionContent['callout']) {
  const external = cta ? /^https?:/.test(cta.href) : false

  return (
    <div className={BAND.body}>
      <Reveal>
        <div className="glass flex flex-col gap-5 rounded-3xl border-l-2 border-l-coral p-7 md:flex-row md:items-center">
          {icon && <span className="text-3xl">{icon}</span>}
          <div className="min-w-0 flex-1">
            {title && <h3 className="font-display text-2xl font-medium text-ink">{title}</h3>}
            {body && <p className="mt-2 leading-relaxed text-muted whitespace-pre-line">{body}</p>}
          </div>
          {cta &&
            (external ? (
              <a
                href={cta.href}
                target="_blank"
                rel="noreferrer"
                className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-coral/40"
              >
                {cta.label}
                <ArrowUpRight size={15} className="text-faint transition-colors group-hover:text-coral" />
              </a>
            ) : (
              <Link
                to={cta.href}
                className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-coral/40"
              >
                {cta.label}
                <ArrowUpRight size={15} className="text-faint transition-colors group-hover:text-coral" />
              </Link>
            ))}
        </div>
      </Reveal>
    </div>
  )
}
