import { useEffect, useState } from 'react'
import { motion, useScroll, useSpring } from 'motion/react'
import { navLinks, NOTION_PAGE_URL } from '../data/content'
import { scrollToTarget } from '../hooks/useLenis'
import { ArrowUpRight } from 'lucide-react'

export default function Nav() {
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
        animate={{
          backgroundColor: scrolled ? 'rgba(12,10,9,0.72)' : 'rgba(12,10,9,0)',
          borderColor: scrolled ? 'rgba(245,235,220,0.1)' : 'rgba(245,235,220,0)',
        }}
        transition={{ duration: 0.3 }}
        className="border-b backdrop-blur-xl"
      >
        <nav className="mx-auto flex max-w-7xl items-center gap-6 px-5 py-3.5 md:px-8">
          <button
            type="button"
            onClick={() => scrollToTarget(0)}
            className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-ink"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-coral to-peach text-sm font-bold text-bg">
              C
            </span>
            Claude<span className="text-coral">-ON</span>
          </button>

          <ul className="ml-2 hidden items-center gap-1 md:flex">
            {navLinks.map(({ id, label }) => (
              <li key={id} className="relative">
                <button
                  type="button"
                  onClick={() => scrollToTarget(`#${id}`)}
                  className={`relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    active === id ? 'text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active === id && (
                    <motion.span
                      layoutId="nav-pill"
                      transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                      className="absolute inset-0 rounded-lg bg-white/[0.06] ring-1 ring-coral/25"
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
            className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-coral to-peach px-4 py-2 text-sm font-semibold text-bg shadow-[0_6px_20px_rgba(217,119,87,0.3)] transition-shadow hover:shadow-[0_8px_28px_rgba(217,119,87,0.45)]"
          >
            Open in Notion <ArrowUpRight size={15} />
          </a>
        </nav>
        <motion.div
          style={{ scaleX: progress }}
          className="h-px origin-left bg-gradient-to-r from-coral to-peach"
        />
      </motion.div>
    </header>
  )
}
