import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useRevealOn } from '@shared/reveal'

interface RevealProps {
  children: ReactNode
  delay?: number
  y?: number
  className?: string
}

/**
 * Gentle fade-up entrance when the element scrolls into view.
 *
 * Two switches turn it off: the band's CMS reveal property, and the reader's
 * own reduced-motion setting — which this used to ignore, so a reader who had
 * asked for less movement still got every entrance on the site. When either is
 * off the final state renders immediately: `initial={false}` makes motion adopt
 * the target as its starting state, so there is no flash.
 */
export default function Reveal({ children, delay = 0, y = 12, className }: RevealProps) {
  // both hooks called unconditionally — `&&` here would short-circuit the second
  const revealOn = useRevealOn()
  const reduced = useReducedMotion()
  const on = revealOn && !reduced
  return (
    <motion.div
      className={className}
      initial={on ? { opacity: 0, y } : false}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.75, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
