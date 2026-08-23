import { motion, useReducedMotion } from 'motion/react'
import { useRevealOn } from '@shared/reveal'

/**
 * Animated mono tag chip used for the "Some Tags" list.
 *
 * Lives in `@components/ui`, so it reads the reveal switch and the reader's
 * reduced-motion setting directly rather than importing `@web`'s section kit —
 * same two inputs `useMotionOn` combines, without the layering violation.
 */
export default function TagChip({ label, index }: { label: string; index: number }) {
  const revealOn = useRevealOn()
  const reduced = useReducedMotion()
  const on = revealOn && !reduced

  return (
    <motion.span
      initial={on ? { opacity: 0, scale: 0.6, y: 14 } : false}
      whileInView={{ opacity: 1, scale: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ type: 'spring', stiffness: 320, damping: 18, delay: index * 0.06 }}
      whileHover={{ scale: 1.1, rotate: index % 2 ? 2 : -2 }}
      className="glass inline-flex cursor-default rounded-full px-4 py-2 font-mono text-sm text-code transition-colors hover:border-coral/40 hover:text-coral"
    >
      {label}
    </motion.span>
  )
}
