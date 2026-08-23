import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react'
import { UserRound, Sun, Moon, Menu, X } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import { scrollToTarget } from '../../hooks/useLenis'
import { useProgress } from '../../context/ProgressContext'
import { useTheme } from '../../context/ThemeProvider'
import { EASE, useMotionOn } from './_tokens'

/** How long a committed nav click holds off scroll measurement, in ms — long
 *  enough for the smooth scroll to arrive. */
const HOLD_MS = 1600

/** Hold measurement until the page arrives. Module scope on purpose: reading the
 *  clock is a click's side effect, never something render may do. */
function holdMeasurement(until: { current: number }) {
  until.current = performance.now() + HOLD_MS
}

/** A bare `#id` scrolls nowhere from another page, so links are page-absolute
 *  (`/#products`). On the page that owns the anchor, scroll instead of navigate. */
function hashOnThisPage(href: string): string | null {
  const hash = href.startsWith('#') ? href : href.match(/^\/?(#.+)$/)?.[1] ?? null
  if (hash) return hash
  const [path, frag] = href.split('#')
  if (frag && (path === '/' || path === '') && window.location.pathname === '/') return `#${frag}`
  if (frag && path === window.location.pathname) return `#${frag}`
  return null
}

export default function Nav({
  wordmark,
  accent,
  links,
  showThemeToggle,
  showAccount,
}: SectionContent['nav']) {
  const { user } = useProgress()
  const { theme, toggleTheme } = useTheme()
  const [active, setActive] = useState('')
  const [scrolled, setScrolled] = useState(false)
  /* Below `md` the link list does not fit the pill, so it moves into a
     disclosure. Without this the bar has no navigation at all on a phone. */
  const [menuOpen, setMenuOpen] = useState(false)
  const motionOn = useMotionOn()
  // computed, not literal: the nav also renders inside preview frames, and two
  // bars sharing one DOM id would break `aria-controls` for both.
  const menuId = useId()
  /**
   * A click *commits* its destination: while the smooth scroll travels
   * (~1.4s), the pill would otherwise report every section it crosses.
   * Measurement is held until the page arrives; scrolling by hand cancels
   * the hold, because the reader has taken back control. (design.md §16)
   */
  const committedUntil = useRef(0)
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 })

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    const cancelHold = () => {
      committedUntil.current = 0
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', cancelHold, { passive: true })
    window.addEventListener('touchstart', cancelHold, { passive: true })

    const observer = new IntersectionObserver(
      (entries) => {
        if (performance.now() < committedUntil.current) return
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id)
        }
      },
      { rootMargin: '-35% 0px -55% 0px' },
    )
    // observe only the anchors this nav actually points at
    for (const link of links) {
      const id = link.href.split('#')[1]
      const el = id ? document.getElementById(id) : null
      if (el) observer.observe(el)
    }

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', cancelHold)
      window.removeEventListener('touchstart', cancelHold)
      observer.disconnect()
    }
  }, [links])

  // Esc closes the disclosure, and widening past `md` closes it too — the
  // links reappear in the pill, and a panel left open would duplicate them.
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    const desktop = window.matchMedia('(min-width: 768px)')
    const onWide = () => desktop.matches && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    desktop.addEventListener('change', onWide)
    return () => {
      window.removeEventListener('keydown', onKey)
      desktop.removeEventListener('change', onWide)
    }
  }, [menuOpen])

  /** Follow a nav link: scroll when its anchor is on this page, navigate otherwise. */
  const go = (href: string) => {
    setMenuOpen(false)
    const hash = hashOnThisPage(href)
    if (hash) {
      // commit the destination and hold measurement while the page travels;
      // hand-scrolling cancels the hold
      setActive(hash.slice(1))
      holdMeasurement(committedUntil)
      scrollToTarget(hash)
    } else {
      window.location.assign(href)
    }
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <motion.div style={{ scaleX: progress }} className="h-[2px] origin-left bg-coral" />
      <div className="flex justify-center px-4">
        <div className="relative">
          <motion.nav
            animate={{ marginTop: scrolled ? 10 : 20, scale: scrolled ? 0.97 : 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 26 }}
            className="glass flex items-center gap-1 rounded-full py-2 pr-2 pl-5 shadow-[var(--shadow-float)]"
          >
            <button
              type="button"
              onClick={() => scrollToTarget(0)}
              className="mr-3 font-display text-lg font-semibold tracking-tight text-ink"
            >
              {wordmark}
              <span className="text-coral">{accent}</span>
            </button>

            <ul className="hidden items-center gap-1 md:flex">
              {links.map((link) => {
                const id = link.href.split('#')[1] ?? ''
                const isActive = Boolean(id) && active === id

                return (
                  <li key={link.href} className="relative">
                    <button
                      type="button"
                      onClick={() => go(link.href)}
                      className={`relative rounded-full px-4 py-2 text-sm transition-colors ${
                        isActive ? 'text-ink' : 'text-muted hover:text-ink'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="nav-pill"
                          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                          className="absolute inset-0 rounded-full bg-tint-2 ring-1 ring-coral/30"
                        />
                      )}
                      <span className="relative">{link.label}</span>
                    </button>
                  </li>
                )
              })}
            </ul>

            {links.length > 0 && (
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-expanded={menuOpen}
                aria-controls={menuId}
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                className="ml-3 inline-flex items-center justify-center rounded-full border border-line p-2 text-muted transition-colors hover:border-coral/40 hover:text-ink md:hidden"
              >
                {menuOpen ? <X size={15} /> : <Menu size={15} />}
              </button>
            )}

            {showThemeToggle && (
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="ml-3 inline-flex items-center justify-center rounded-full border border-line p-2 text-muted transition-colors hover:border-coral/40 hover:text-ink"
              >
                {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            )}

            {showAccount && (
              <Link
                to={user ? '/profile' : '/login'}
                className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-semibold text-muted transition-colors hover:border-coral/40 hover:text-ink"
              >
                {user ? 'Profile' : 'Login'} <UserRound size={15} />
              </Link>
            )}
          </motion.nav>

          {/* The same links as a panel under the pill, below `md`. */}
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                id={menuId}
                initial={motionOn ? { opacity: 0, y: -8 } : false}
                animate={{ opacity: 1, y: 0 }}
                exit={motionOn ? { opacity: 0, y: -8 } : undefined}
                transition={{ duration: 0.22, ease: EASE }}
                className="glass-panel absolute inset-x-0 top-full mt-2 overflow-hidden rounded-3xl p-2 md:hidden"
              >
                <ul>
                  {links.map((link) => {
                    const id = link.href.split('#')[1] ?? ''
                    const isActive = Boolean(id) && active === id
                    return (
                      <li key={link.href}>
                        <button
                          type="button"
                          onClick={() => go(link.href)}
                          className={`w-full rounded-2xl px-4 py-2.5 text-left text-sm transition-colors ${
                            isActive
                              ? 'bg-tint-2 text-ink'
                              : 'text-muted hover:bg-tint-1 hover:text-ink'
                          }`}
                        >
                          {link.label}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  )
}
