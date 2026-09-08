import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useSpring } from 'motion/react'
import { ArrowLeft, UserRound, Sun, Moon } from 'lucide-react'
import StatusPill from './ui/StatusPill'
import type { SectionStatus } from '../data/subpages'
import { useProgress } from '../context/ProgressContext'
import { useTheme } from '../context/ThemeProvider'
import Footer from './Footer'

interface Crumb {
  label: string
  to: string
}

interface SubpageLayoutProps {
  icon: string
  title: string
  subtitle?: string
  status?: SectionStatus
  crumbs: Crumb[]
  children: ReactNode
  /** widen the content column (used by pages with a far-right table of contents) */
  wide?: boolean
  /**
   * The children bring their own container.
   *
   * CMS section bands are already `mx-auto max-w-7xl px-6`, so wrapping them in
   * this layout's own padded column insets them a second time and the body
   * stops lining up with the title above it. Pair with `wide` so the header
   * measures the same as the bands underneath it.
   */
  bare?: boolean
  /** optional control rendered top-right of the title row (e.g. a "next lesson" link) */
  headerAction?: ReactNode
  /**
   * A rail rendered beside the body — the lesson's "On this page" list.
   *
   * It is placed inside a `relative` wrapper that spans exactly the body, so
   * the rail can position itself in the margin next to the bands and stop at
   * the footer instead of floating over it. It sits OUTSIDE `<main>`: it is
   * navigation about the article, not part of it.
   */
  aside?: ReactNode
}

/** Shared shell for every sub-page: breadcrumb nav, animated header, footer. */
export default function SubpageLayout({
  icon,
  title,
  subtitle,
  status,
  crumbs,
  children,
  wide = false,
  bare = false,
  headerAction,
  aside,
}: SubpageLayoutProps) {
  const { user } = useProgress()
  const { theme, toggleTheme } = useTheme()
  const container = wide ? 'max-w-7xl' : 'max-w-5xl'
  const { scrollYProgress } = useScroll()
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 })

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="relative min-h-screen"
    >
      {/* top bar */}
      <header className="fixed inset-x-0 top-0 z-50">
        <motion.div
          style={{ scaleX: progress }}
          className="h-[2px] origin-left bg-coral"
        />
        <div className="flex justify-center px-4">
          <nav className="glass mt-4 flex w-full max-w-4xl items-center gap-2 rounded-full px-3 py-2 shadow-[var(--shadow-float)]">
            <Link
              to={crumbs[crumbs.length - 1].to}
              className="group flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:bg-tint-2 hover:text-ink"
            >
              <ArrowLeft size={15} className="transition-transform group-hover:-translate-x-0.5" />
              Back
            </Link>
            <span className="h-4 w-px bg-line" />
            <div className="flex min-w-0 items-center gap-1.5 overflow-hidden font-mono text-xs text-faint">
              {crumbs.map((c) => (
                <span key={c.to} className="flex shrink-0 items-center gap-1.5">
                  <Link to={c.to} className="transition-colors hover:text-coral">
                    {c.label}
                  </Link>
                  <span>/</span>
                </span>
              ))}
              <span className="truncate text-muted">{title}</span>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="ml-auto inline-flex shrink-0 items-center justify-center rounded-full p-1.5 text-muted transition-colors hover:bg-tint-2 hover:text-ink"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            <Link
              to={user ? '/profile' : '/login'}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-tint-2 hover:text-ink"
            >
              {user ? 'Profile' : 'Login'} <UserRound size={13} />
            </Link>
          </nav>
        </div>
      </header>

      {/* page header — horizontal editorial layout, flows straight into content */}
      <div className="relative overflow-hidden">
        {/* structured backdrop: a quiet vertical wash + a glowing top hairline.
            no floating blobs. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-x-0 top-0 h-40 bg-coral/[0.05]" />
          <div className="absolute inset-x-0 top-0 h-px bg-coral/30" />
        </div>
        <div className={`relative mx-auto ${container} px-6 pt-36 pb-14`}>
          {/* eyebrow: breadcrumb path on the left, status pulled up to the right */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center justify-between gap-4"
          >
            <span className="truncate font-mono text-[11px] tracking-[0.3em] text-faint uppercase">
              {crumbs.map((c) => c.label).join(' / ')}
            </span>
            {status && <StatusPill status={status} />}
          </motion.div>

          {/* title row: icon beside the title, not stacked above it */}
          <div className="mt-8 flex items-start justify-between gap-5">
            <div className="flex min-w-0 items-center gap-5">
              <motion.div
                initial={{ opacity: 0, scale: 0.8, rotate: -6 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 220, damping: 18, delay: 0.1 }}
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-coral/15 text-[2rem] leading-none ring-1 ring-coral/30 shadow-[0_10px_30px_color-mix(in_srgb,var(--color-coral)_18%,transparent)] md:h-20 md:w-20 md:text-4xl"
              >
                <span aria-hidden>{icon}</span>
              </motion.div>
              <motion.h1
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.7, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="min-w-0 font-display text-4xl font-semibold tracking-tight text-ink md:text-6xl"
              >
                {title}
                {subtitle && (
                  <span className="text-gradient block text-2xl italic md:text-3xl">{subtitle}</span>
                )}
              </motion.h1>
            </div>
            {headerAction && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="hidden shrink-0 pt-2 sm:block"
              >
                {headerAction}
              </motion.div>
            )}
          </div>
        </div>
      </div>

      <div className="relative">
        <main className={bare ? 'relative pb-32' : `relative mx-auto ${container} px-6 pb-32`}>
          {children}
        </main>
        {aside}
      </div>

      <Footer />
    </motion.div>
  )
}
