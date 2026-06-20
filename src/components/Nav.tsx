import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useSpring } from 'motion/react'
import { navLinks, NOTION_PAGE_URL } from '../data/content'
import { scrollToTarget } from '../hooks/useLenis'
import { ArrowUpRight, UserRound } from 'lucide-react'
import { useProgress } from '../context/ProgressContext'

export default function Nav() {
  const { user } = useProgress()
  const [active, setActive] = useState('overview')
  const [scrolled, setScrolled] = useState(false)
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 })

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id)
        }
      },
      { rootMargin: '-35% 0px -55% 0px' },
    )
    navLinks.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })

    return () => {
      window.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [])

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <motion.div
        style={{ scaleX: progress }}
        className="h-[2px] origin-left bg-gradient-to-r from-coral to-peach"
      />
      <div className="flex justify-center px-4">
        <motion.nav
          animate={{ marginTop: scrolled ? 10 : 20, scale: scrolled ? 0.97 : 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 26 }}
          className="glass flex items-center gap-1 rounded-full py-2 pr-2 pl-5 shadow-[0_8px_40px_rgba(0,0,0,0.45)]"
        >
          <button
            type="button"
            onClick={() => scrollToTarget(0)}
            className="mr-3 font-display text-lg font-semibold tracking-tight text-ink"
          >
            Claude<span className="text-coral">-ON</span>
          </button>

          <ul className="hidden items-center gap-1 md:flex">
            {navLinks.map(({ id, label }) => (
              <li key={id} className="relative">
                <button
                  type="button"
                  onClick={() => scrollToTarget(`#${id}`)}
                  className={`relative rounded-full px-4 py-2 text-sm transition-colors ${
                    active === id ? 'text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active === id && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                      className="absolute inset-0 rounded-full bg-white/[0.07] ring-1 ring-coral/30"
                    />
                  )}
                  <span className="relative">{label}</span>
                </button>
              </li>
            ))}
          </ul>

          <a
            href={NOTION_PAGE_URL}
            target="_blank"
            rel="noreferrer"
            className="ml-3 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-coral to-peach px-4 py-2 text-sm font-semibold text-bg transition-transform hover:scale-105"
          >
            Notion <ArrowUpRight size={15} />
          </a>
          <Link
            to={user ? '/profile' : '/login'}
            className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-semibold text-muted transition-colors hover:border-coral/40 hover:text-ink"
          >
            {user ? 'Profile' : 'Login'} <UserRound size={15} />
          </Link>
        </motion.nav>
      </div>
    </header>
  )
}
