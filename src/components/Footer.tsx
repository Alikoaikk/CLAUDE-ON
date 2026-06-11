import { ArrowUp, ArrowUpRight } from 'lucide-react'
import { NOTION_PAGE_URL } from '../data/content'
import { scrollToTarget } from '../hooks/useLenis'

export default function Footer() {
  return (
    <footer className="relative mt-16 overflow-hidden border-t border-line">
      {/* drifting oversized outline wordmark */}
      <div className="pointer-events-none select-none" aria-hidden>
        <div className="animate-marquee flex whitespace-nowrap py-10">
          {Array.from({ length: 4 }).map((_, i) => (
            <span
              key={i}
              className="outline-text px-8 font-display text-[16vw] leading-none font-semibold tracking-tight"
            >
              CLAUDE-ON
            </span>
          ))}
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 pb-12 md:flex-row">
        <p className="text-sm text-faint">
          Built from the{' '}
          <a
            href={NOTION_PAGE_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-muted underline decoration-coral/50 underline-offset-4 transition-colors hover:text-coral"
          >
            Claude-ON Notion page <ArrowUpRight size={13} />
          </a>
        </p>
        <p className="font-mono text-xs tracking-widest text-faint">🗓️ LAST UPDATED — JUNE 2026</p>
        <button
          type="button"
          onClick={() => scrollToTarget(0)}
          aria-label="Back to top"
          className="glass group rounded-full p-3.5 transition-colors hover:border-coral/40"
        >
          <ArrowUp size={18} className="text-muted transition-all group-hover:-translate-y-0.5 group-hover:text-coral" />
        </button>
      </div>
    </footer>
  )
}
