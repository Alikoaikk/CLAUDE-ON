import { useState, type ReactNode } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { ChevronRight } from 'lucide-react'

interface CollapseProps {
  title: string
  icon?: ReactNode
  children: ReactNode
  defaultOpen?: boolean
  nested?: boolean
}

/** Notion-style toggle block with animated height + rotating chevron. */
export default function Collapse({ title, icon, children, defaultOpen = false, nested = false }: CollapseProps) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className={`glass liquid overflow-hidden rounded-2xl ${nested ? 'bg-white/[0.02]' : ''}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="group flex w-full items-center gap-3 px-6 py-5 text-left transition-colors hover:bg-white/[0.03]"
      >
        <motion.span
          animate={{ rotate: open ? 90 : 0 }}
          transition={{ type: 'spring', stiffness: 280, damping: 22 }}
          className="text-coral"
        >
          <ChevronRight size={18} />
        </motion.span>
        {icon}
        <span className={`font-medium tracking-tight ${nested ? 'text-base text-muted' : 'text-lg text-ink'}`}>
          {title}
        </span>
        <span className="ml-auto font-mono text-[10px] tracking-[0.3em] text-faint uppercase opacity-0 transition-opacity group-hover:opacity-100">
          {open ? 'collapse' : 'expand'}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="border-t border-line px-6 py-6">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
