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

/** Shared section shell: editorial chapter marker, serif headline, guiding lead.
 *  `kicker` is "NN — words"; the number becomes a large chapter index. */
export default function Section({ id, kicker, title, lead, children, className = '' }: SectionProps) {
  const [num, ...rest] = kicker.split('—')
  const chapter = num.trim()
  const label = rest.join('—').trim()

  return (
    <section id={id} className={`relative mx-auto w-full max-w-7xl px-6 py-24 md:py-32 ${className}`}>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-6 flex items-center gap-4">
          <span className="font-display text-2xl font-semibold text-coral tabular-nums">{chapter}</span>
          <span className="h-px w-10 bg-coral/50" />
          {label && (
            <span className="font-mono text-xs tracking-[0.3em] text-faint uppercase">{label}</span>
          )}
        </div>
        <h2 className="font-display text-[2.5rem] leading-[1.05] font-semibold tracking-tight text-ink md:text-6xl">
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
