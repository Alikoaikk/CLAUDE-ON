import { motion } from 'motion/react'
import type { SectionContent } from '@shared/content'
import { useRevealOn } from '@shared/reveal'

export default function StatRow({ heading, stats }: SectionContent['stat_row']) {
  const revealOn = useRevealOn()
  return (
    <div className="mx-auto w-full max-w-7xl px-6 py-6">
      {heading && <h3 className="mb-8 font-display text-3xl font-medium text-ink">{heading}</h3>}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border border-line bg-line md:grid-cols-4">
        {stats.map((stat, i) => (
          <motion.div
            key={`${stat.label}-${i}`}
            initial={revealOn ? { opacity: 0, y: 16 } : false}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.55, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="bg-surface px-6 py-8 text-center"
          >
            <div className="font-display text-4xl font-semibold text-gradient tabular-nums md:text-5xl">
              {stat.figure}
            </div>
            <div className="mt-2 font-mono text-[11px] tracking-[0.2em] text-faint uppercase">
              {stat.label}
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}
