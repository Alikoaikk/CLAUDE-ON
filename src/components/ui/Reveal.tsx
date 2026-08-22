import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { useRevealOn } from '@shared/reveal'

interface RevealProps {
  children: ReactNode
  delay?: number
  y?: number
  className?: string
}

/**
 * Gentle fade-up entrance when the element scrolls into view.
 * When the band's reveal switch is off, the final state renders immediately —
 * `initial={false}` makes motion adopt the target as the starting state.
 */
export default function Reveal({ children, delay = 0, y = 12, className }: RevealProps) {
  const on = useRevealOn()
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
