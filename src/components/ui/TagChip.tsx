import { motion } from 'motion/react'

/** Animated mono tag chip used for the "Some Tags" list. */
export default function TagChip({ label, index }: { label: string; index: number }) {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.6, y: 14 }}
      whileInView={{ opacity: 1, scale: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ type: 'spring', stiffness: 320, damping: 18, delay: index * 0.06 }}
      whileHover={{ scale: 1.1, rotate: index % 2 ? 2 : -2 }}
      className="glass inline-flex cursor-default rounded-full px-4 py-2 font-mono text-sm text-peach transition-colors hover:border-coral/40 hover:text-coral"
    >
      {label}
    </motion.span>
  )
}
