/**
 * The page for an address nothing answers at.
 *
 * The router used to render `Home` for every unknown URL, which is worse than
 * it sounds: a mistyped or dead link looked like a working front page, and a
 * crawler saw the same page at a hundred addresses. This says what happened
 * once, in the site's own language, and points at the three places worth going.
 *
 * It carries the same chrome as a `site` page — the shared nav above, the
 * shared footer below — so it reads as part of the site rather than a browser
 * error, and it asks search engines not to index it.
 */

import { useEffect } from 'react'
import { SECTION_REGISTRY } from '@shared/registry'
import { PillLink, Rise } from '@web/sections/_kit'
import { getNav } from '../data/cms'
import Footer from '../components/Footer'

/** Tab title, and a `noindex` that lives exactly as long as this page does. */
function useNotFoundMeta() {
  useEffect(() => {
    document.title = 'Not found — Claude-ON'

    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex'
    document.head.appendChild(robots)
    // removed on unmount: the next page the reader opens is a real one, and a
    // stale noindex left behind would quietly hide it from search
    return () => robots.remove()
  }, [])
}

export default function NotFoundPage() {
  const nav = getNav()
  const NavComponent = SECTION_REGISTRY.nav.Component
  useNotFoundMeta()

  return (
    <>
      {nav && nav.type === 'nav' && <NavComponent {...nav.content} />}
      <main className="flex min-h-[80svh] items-center">
        <div className="relative mx-auto w-full max-w-7xl px-6 py-32 md:py-40">
          <Rise>
            {/* the kit's eyebrow, written out: `TYPE.eyebrow` bakes in
                `text-faint`, and appending `text-coral` does nothing — both are
                text-colour utilities and the cascade, not the class order,
                picks the winner */}
            <p className="font-mono text-[11px] tracking-[0.25em] text-coral uppercase">404</p>
            <h1 className="mt-4 font-display text-[2.5rem] leading-[1.05] font-semibold tracking-tight text-ink md:text-6xl">
              {'There’s nothing at this address.'}
            </h1>
            <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted">
              The page you asked for has moved, been renamed, or never existed. Everything
              the site does have starts from one of these.
            </p>
          </Rise>
          <Rise index={1} className="mt-10 flex flex-wrap gap-3">
            <PillLink cta={{ label: 'Home', href: '/' }} tone="loud" />
            <PillLink cta={{ label: 'Claude Code', href: '/claude-code' }} />
            <PillLink cta={{ label: 'Claude Design', href: '/claude-design' }} />
          </Rise>
        </div>
      </main>
      <Footer />
    </>
  )
}
