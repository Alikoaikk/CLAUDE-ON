import type { ReactNode } from 'react'
import { motion } from 'motion/react'

interface SectionProps {
  id: string
  kicker: string
  title: string
  /** friendly 1–2 sentence intro that orients the reader (the "learning" voice) */
  lead?: ReactNode
  children: ReactNode
  className?: string
}

/** Shared section shell: mono kicker, serif headline, optional guiding lead. */
export default function Section({ id, kicker, title, lead, children, className = '' }: SectionProps) {
  return (
    <section id={id} className={`relative mx-auto w-full max-w-7xl px-6 py-24 md:py-32 ${className}`}>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      >
        <p className="mb-3 font-mono text-xs tracking-[0.35em] text-coral uppercase">{kicker}</p>
        <h2 className="font-display text-4xl font-medium tracking-tight text-ink md:text-6xl">
          {title}
        </h2>
        {lead && (
          <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted">{lead}</p>
        )}
      </motion.div>
      {children}
    </section>
  )
}
