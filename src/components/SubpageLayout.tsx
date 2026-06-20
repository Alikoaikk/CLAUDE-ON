import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion, useScroll, useSpring } from 'motion/react'
import { ArrowLeft, ArrowUpRight, UserRound } from 'lucide-react'
import StatusPill from './ui/StatusPill'
import type { SectionStatus } from '../data/subpages'
import { scrollToTarget } from '../hooks/useLenis'
import { ArrowUp } from 'lucide-react'
import { useProgress } from '../context/ProgressContext'

interface Crumb {
  label: string
  to: string
}

interface SubpageLayoutProps {
  icon: string
  title: string
  subtitle?: string
  status?: SectionStatus
  notionUrl: string
  crumbs: Crumb[]
  children: ReactNode
  /** widen the content column (used by pages with a far-right table of contents) */
  wide?: boolean
}

/** Shared shell for every sub-page: breadcrumb nav, animated header, footer. */
export default function SubpageLayout({
  icon,
  title,
  subtitle,
  status,
  notionUrl,
  crumbs,
  children,
  wide = false,
}: SubpageLayoutProps) {
  const { user } = useProgress()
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
          className="h-[2px] origin-left bg-gradient-to-r from-coral to-peach"
        />
        <div className="flex justify-center px-4">
          <nav className="glass mt-4 flex w-full max-w-4xl items-center gap-2 rounded-full px-3 py-2 shadow-[0_8px_40px_rgba(0,0,0,0.45)]">
            <Link
              to={crumbs[crumbs.length - 1].to}
              className="group flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm text-muted transition-colors hover:bg-white/[0.05] hover:text-ink"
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
            <a
              href={notionUrl}
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-coral transition-colors hover:bg-coral/10"
            >
              Notion <ArrowUpRight size={13} />
            </a>
            <Link
              to={user ? '/profile' : '/login'}
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:bg-white/[0.05] hover:text-ink"
            >
              {user ? 'Profile' : 'Login'} <UserRound size={13} />
            </Link>
          </nav>
        </div>
      </header>

      {/* page header */}
      <div className="relative overflow-hidden">
        <div className="glow-blob animate-float-slow top-[-40%] left-[-10%] h-[45vmax] w-[45vmax] bg-coral/12" />
        <div className="glow-blob animate-float-slow right-[-20%] bottom-[-50%] h-[35vmax] w-[35vmax] bg-peach/8 [animation-delay:-7s]" />
        <div className={`relative mx-auto ${container} px-6 pt-40 pb-16`}>
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 200, damping: 16, delay: 0.15 }}
            className="text-6xl"
          >
            {icon}
          </motion.div>
          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 font-display text-5xl font-semibold tracking-tight text-ink md:text-7xl"
          >
            {title}
            {subtitle && <span className="text-gradient block text-3xl italic md:text-4xl">{subtitle}</span>}
          </motion.h1>
          {status && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="mt-6"
            >
              <StatusPill status={status} />
            </motion.div>
          )}
        </div>
      </div>

      <main className={`relative mx-auto ${container} px-6 pb-32`}>{children}</main>

      <footer className="border-t border-line">
        <div className={`mx-auto flex ${container} items-center justify-between px-6 py-10`}>
          <p className="text-sm text-faint">
            Mirrored from{' '}
            <a
              href={notionUrl}
              target="_blank"
              rel="noreferrer"
              className="text-muted underline decoration-coral/50 underline-offset-4 transition-colors hover:text-coral"
            >
              this Notion page
            </a>
          </p>
          <button
            type="button"
            onClick={() => scrollToTarget(0)}
            aria-label="Back to top"
            className="glass group rounded-full p-3 transition-colors hover:border-coral/40"
          >
            <ArrowUp size={16} className="text-muted transition-all group-hover:-translate-y-0.5 group-hover:text-coral" />
          </button>
        </div>
      </footer>
    </motion.div>
  )
}
