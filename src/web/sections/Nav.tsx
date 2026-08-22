import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useSpring } from 'motion/react'
import { UserRound, Sun, Moon } from 'lucide-react'
import type { SectionContent } from '@shared/content'
import { scrollToTarget } from '../../hooks/useLenis'
import { useProgress } from '../../context/ProgressContext'
import { useTheme } from '../../context/ThemeProvider'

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

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <motion.div style={{ scaleX: progress }} className="h-[2px] origin-left bg-coral" />
      <div className="flex justify-center px-4">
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
                    onClick={() => {
                      const hash = hashOnThisPage(link.href)
                      if (hash) {
                        // commit the destination and hold measurement while
                        // the page travels; hand-scrolling cancels the hold
                        setActive(hash.slice(1))
                        committedUntil.current = performance.now() + 1600
                        scrollToTarget(hash)
                      } else {
                        window.location.assign(link.href)
                      }
                    }}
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
      </div>
    </header>
  )
}
