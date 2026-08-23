import { useRef, type ReactNode, type MouseEvent } from 'react'
import { motion, useMotionValue, useMotionTemplate, useTransform } from 'motion/react'

interface TiltCardProps {
  children: ReactNode
  className?: string
}

/** Static card with a specular highlight that follows the cursor. */
export default function TiltCard({ children, className = '' }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)

  const glowX = useTransform(px, (v) => v * 100)
  const glowY = useTransform(py, (v) => v * 100)
  const glow = useMotionTemplate`radial-gradient(460px circle at ${glowX}% ${glowY}%, color-mix(in srgb, var(--color-coral) 10%, transparent), transparent 68%)`

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    px.set((e.clientX - rect.left) / rect.width)
    py.set((e.clientY - rect.top) / rect.height)
  }

  const onLeave = () => {
    px.set(0.5)
    py.set(0.5)
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className={`group relative ${className}`}
    >
      {children}
      <motion.div
        style={{ background: glow }}
        className="pointer-events-none absolute inset-0 z-10 rounded-3xl opacity-0 transition-opacity duration-500 group-hover:opacity-100"
      />
    </motion.div>
  )
}
