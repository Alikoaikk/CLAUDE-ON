import { motion } from 'motion/react'
import type { SectionContent } from '@shared/content'
import { useMotionOn } from './_tokens'
import InlineMd from '../../components/ui/InlineMd'

/**
 * The editorial chapter marker that opens a band: large index, rule, tracked
 * label, serif headline, guiding lead. Sections that follow it render beneath.
 */
export default function SectionIntro({
  chapter,
  kicker,
  title,
  lead,
  anchorId,
}: SectionContent['section_intro']) {
  const revealOn = useMotionOn()
  return (
    <section id={anchorId || undefined} className="relative mx-auto w-full max-w-7xl px-6 pt-24 md:pt-32">
      <motion.div
        initial={revealOn ? { opacity: 0, y: 14 } : false}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-80px' }}
        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-6 flex items-center gap-4">
          {chapter && (
            <span className="font-display text-2xl font-semibold text-coral tabular-nums">{chapter}</span>
          )}
          <span className="h-px w-10 bg-coral/50" />
          {kicker && (
            <span className="font-mono text-xs tracking-[0.3em] text-faint uppercase">{kicker}</span>
          )}
        </div>
        <h2 className="font-display text-[2.5rem] leading-[1.05] font-semibold tracking-tight text-ink md:text-6xl">
          {title}
        </h2>
        {lead && (
          <p className="mt-5 max-w-prose text-lg leading-relaxed text-muted">
            <InlineMd text={lead} />
          </p>
        )}
      </motion.div>
    </section>
  )
}
