import { Link } from 'react-router-dom'
import { ArrowUp } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import { scrollToTarget } from '../../hooks/useLenis'

/**
 * The site's closing band. Chrome, like the nav: stored once, site-wide,
 * rendered below <main> as its own <footer> landmark on every page — so a
 * wording change is made once, not once per page. (design.md §5.4)
 */
export default function Footer({
  marquee,
  note,
  stamp,
  links,
  showBackToTop,
}: SectionContent['footer']) {
  return (
    <footer className="relative mt-16 overflow-hidden border-t border-line">
      {/* drifting oversized outline wordmark */}
      {marquee && (
        <div className="pointer-events-none select-none" aria-hidden>
          <div className="animate-marquee flex whitespace-nowrap py-10">
            {Array.from({ length: 4 }).map((_, i) => (
              <span
                key={i}
                className="outline-text px-8 font-display text-[16vw] leading-none font-semibold tracking-tight"
              >
                {marquee}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 pb-12 md:flex-row">
        {note && <p className="text-sm text-faint">{note}</p>}

        {links.length > 0 && (
          <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {links.map((link, i) => {
              const external = /^https?:/.test(link.href)
              const cls = 'text-sm text-faint transition-colors hover:text-ink'
              return (
                <li key={i}>
                  {external ? (
                    <a href={link.href} target="_blank" rel="noreferrer" className={cls}>
                      {link.label}
                    </a>
                  ) : (
                    <Link to={link.href} className={cls}>
                      {link.label}
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        )}

        {stamp && <p className="font-mono text-xs tracking-widest text-faint">{stamp}</p>}

        {showBackToTop && (
          <button
            type="button"
            onClick={() => scrollToTarget(0)}
            aria-label="Back to top"
            className="glass group rounded-full p-3.5 transition-colors hover:border-coral/40"
          >
            <ArrowUp
              size={18}
              className="text-muted transition-all group-hover:-translate-y-0.5 group-hover:text-coral"
            />
          </button>
        )}
      </div>
    </footer>
  )
}
