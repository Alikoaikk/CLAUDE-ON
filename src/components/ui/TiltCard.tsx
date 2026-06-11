import { useRef, type ReactNode, type MouseEvent } from 'react'
import { motion, useMotionValue, useSpring, useMotionTemplate, useTransform } from 'motion/react'

interface TiltCardProps {
  children: ReactNode
  className?: string
}

/** 3D tilt card with a specular highlight that follows the cursor. */
export default function TiltCard({ children, className = '' }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)

  const rotateX = useSpring(useTransform(py, [0, 1], [3.5, -3.5]), { stiffness: 220, damping: 24 })
  const rotateY = useSpring(useTransform(px, [0, 1], [-4.5, 4.5]), { stiffness: 220, damping: 24 })
  const glowX = useTransform(px, (v) => v * 100)
  const glowY = useTransform(py, (v) => v * 100)
  const glow = useMotionTemplate`radial-gradient(420px circle at ${glowX}% ${glowY}%, rgba(217,119,87,0.16), transparent 65%)`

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
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      whileHover={{ scale: 1.01 }}
      className={`group relative ${className}`}
    >
      <motion.div
        style={{ background: glow }}
        className="pointer-events-none absolute inset-0 rounded-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      {children}
    </motion.div>
  )
}
